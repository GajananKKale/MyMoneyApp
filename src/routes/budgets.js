const express = require('express');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { assertId } = require('../utils/validators');
const schemas = require('../schemas');
const { listBudgetsWithUsage } = require('../services/budgets');

const router = express.Router();

async function prepare(userId, d, excludeId) {
  const data = { ...d, category: d.category || null };
  if (data.period !== 'custom') { data.startDate = null; data.endDate = null; }
  if (data.category) {
    const cat = await Category.findOne({ _id: data.category, user: userId, type: 'expense' });
    if (!cat) throw new HttpError(400, 'Expense category not found');
  }
  if (data.period !== 'custom') {
    const dup = await Budget.findOne({ user: userId, category: data.category, period: data.period, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
    if (dup) throw new HttpError(409, 'You already have this budget. Edit it instead.');
  }
  return data;
}

router.get('/', asyncHandler(async (req, res) => {
  res.json({ budgets: await listBudgetsWithUsage(req.userId) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = await prepare(req.userId, schemas.budget.parse(req.body));
  const b = await Budget.create({ ...data, user: req.userId });
  res.status(201).json({ budget: b });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const data = await prepare(req.userId, schemas.budget.parse(req.body), req.params.id);
  const b = await Budget.findOneAndUpdate({ _id: req.params.id, user: req.userId }, data, { new: true, runValidators: true });
  if (!b) throw new HttpError(404, 'Budget not found');
  res.json({ budget: b });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const b = await Budget.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!b) throw new HttpError(404, 'Budget not found');
  res.json({ ok: true });
}));

module.exports = router;
