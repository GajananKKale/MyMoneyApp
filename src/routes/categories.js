const express = require('express');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { assertId } = require('../utils/validators');
const schemas = require('../schemas');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const q = { user: req.userId };
  if (req.query.type === 'expense' || req.query.type === 'income') q.type = req.query.type;
  const categories = await Category.find(q).sort({ type: 1, createdAt: 1 }).lean();
  res.json({ categories });
}));

router.post('/', asyncHandler(async (req, res) => {
  const d = schemas.category.parse(req.body);
  d.subcategories = [...new Set(d.subcategories)];
  const cat = await Category.create({ ...d, user: req.userId });
  res.status(201).json({ category: cat });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const d = schemas.category.parse(req.body);
  d.subcategories = [...new Set(d.subcategories)];
  const existing = await Category.findOne({ _id: req.params.id, user: req.userId });
  if (!existing) throw new HttpError(404, 'Category not found');
  if (existing.type !== d.type) throw new HttpError(400, 'A category cannot change between expense and income');
  Object.assign(existing, d);
  await existing.save();
  res.json({ category: existing });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const used = await Transaction.exists({ user: req.userId, category: req.params.id });
  if (used) throw new HttpError(409, 'This category has transactions, so it cannot be deleted. Edit it instead.');
  await Budget.deleteMany({ user: req.userId, category: req.params.id });
  const cat = await Category.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!cat) throw new HttpError(404, 'Category not found');
  res.json({ ok: true });
}));

module.exports = router;
