const express = require('express');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const Account = require('../models/Account');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { assertId, escapeRegex } = require('../utils/validators');
const schemas = require('../schemas');
const { getRange } = require('../utils/dateRanges');
const { alertsAfterExpense } = require('../services/budgets');

const router = express.Router();

const POPULATE = [
  { path: 'category', select: 'name icon color' },
  { path: 'account', select: 'name' },
  { path: 'toAccount', select: 'name' },
];

/** Checks that every referenced record really belongs to this user. */
async function validateAndClean(userId, d) {
  const data = { ...d, date: d.date || new Date() };
  const countMine = (ids) => Account.countDocuments({ user: userId, _id: { $in: ids } });

  if (data.type === 'transfer') {
    if (!data.toAccount) throw new HttpError(400, 'Choose the account to transfer to');
    if (String(data.toAccount) === String(data.account)) throw new HttpError(400, 'From and To accounts must be different');
    if ((await countMine([data.account, data.toAccount])) !== 2) throw new HttpError(400, 'Account not found');
    data.category = null;
    data.subcategory = '';
  } else {
    data.toAccount = null;
    if (!data.category) throw new HttpError(400, 'Choose a category');
    if ((await countMine([data.account])) !== 1) throw new HttpError(400, 'Account not found');
    const cat = await Category.findOne({ _id: data.category, user: userId });
    if (!cat) throw new HttpError(400, 'Category not found');
    if (cat.type !== data.type) throw new HttpError(400, `That is an ${cat.type} category`);
  }
  return data;
}

router.get('/', asyncHandler(async (req, res) => {
  const q = { user: req.userId };
  const { type, category, account, search, preset, from, to, minAmount, maxAmount } = req.query;

  if (['income', 'expense', 'transfer'].includes(type)) q.type = type;
  if (category) { assertId(category); q.category = category; }
  if (account) { assertId(account); q.$or = [{ account }, { toAccount: account }]; }

  if (preset) {
    const range = getRange(String(preset), { from, to });
    if (!range) throw new HttpError(400, 'Invalid date range');
    if (range.from || range.to) {
      q.date = {};
      if (range.from) q.date.$gte = range.from;
      if (range.to) q.date.$lt = range.to;
    }
  }

  if (minAmount || maxAmount) {
    q.amount = {};
    if (minAmount) q.amount.$gte = parseInt(minAmount, 10);
    if (maxAmount) q.amount.$lte = parseInt(maxAmount, 10);
  }

  if (search && String(search).trim()) {
    const rx = new RegExp(escapeRegex(String(search).trim().slice(0, 60)), 'i');
    const searchOr = [{ merchant: rx }, { description: rx }, { notes: rx }, { tags: rx }, { subcategory: rx }];
    q.$and = [{ $or: searchOr }];
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));

  const [items, total] = await Promise.all([
    Transaction.find(q).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate(POPULATE).lean(),
    Transaction.countDocuments(q),
  ]);
  res.json({ items, total, page, hasMore: page * limit < total });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const tx = await Transaction.findOne({ _id: req.params.id, user: req.userId }).populate(POPULATE).lean();
  if (!tx) throw new HttpError(404, 'Transaction not found');
  res.json({ transaction: tx });
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = await validateAndClean(req.userId, schemas.transaction.parse(req.body));
  const tx = await Transaction.create({ ...data, user: req.userId });
  const budgetAlerts = tx.type === 'expense' ? await alertsAfterExpense(req.userId, tx) : [];
  const populated = await Transaction.findById(tx._id).populate(POPULATE).lean();
  res.status(201).json({ transaction: populated, budgetAlerts });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const data = await validateAndClean(req.userId, schemas.transaction.parse(req.body));
  const tx = await Transaction.findOneAndUpdate({ _id: req.params.id, user: req.userId }, data, { new: true, runValidators: true })
    .populate(POPULATE).lean();
  if (!tx) throw new HttpError(404, 'Transaction not found');
  res.json({ transaction: tx });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const tx = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!tx) throw new HttpError(404, 'Transaction not found');
  res.json({ ok: true });
}));

module.exports = router;
