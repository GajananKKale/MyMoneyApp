const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { getRange, PRESETS } = require('../utils/dateRanges');
const reports = require('../services/reports');
const Transaction = require('../models/Transaction');
const { getAccountsWithBalances } = require('../services/balances');
const { listBudgetsWithUsage } = require('../services/budgets');

const router = express.Router();

function rangeFromQuery(req) {
  const preset = String(req.query.preset || 'this_month');
  if (!PRESETS.includes(preset)) throw new HttpError(400, 'Unknown period');
  const range = getRange(preset, { from: req.query.from, to: req.query.to });
  if (!range) throw new HttpError(400, 'Invalid date range. Use YYYY-MM-DD and make sure the end is after the start.');
  return { preset, range };
}

const rangeOut = (range) => ({ from: range.from, to: range.to, label: range.label });

router.get('/summary', asyncHandler(async (req, res) => {
  const { preset, range } = rangeFromQuery(req);
  res.json({ range: rangeOut(range), summary: await reports.summary(req.userId, preset, range) });
}));

router.get('/by-category', asyncHandler(async (req, res) => {
  const { range } = rangeFromQuery(req);
  const type = req.query.type === 'income' ? 'income' : 'expense';
  res.json({ range: rangeOut(range), type, categories: await reports.byCategory(req.userId, range, type) });
}));

router.get('/trend', asyncHandler(async (req, res) => {
  const { range } = rangeFromQuery(req);
  const g = ['day', 'month'].includes(req.query.granularity) ? req.query.granularity : 'auto';
  res.json({ range: rangeOut(range), ...(await reports.trend(req.userId, range, g)) });
}));

// One call that powers the whole dashboard screen
router.get('/dashboard', asyncHandler(async (req, res) => {
  const { preset, range } = rangeFromQuery(req);
  const [summary, categories, accounts, budgets, recent, count] = await Promise.all([
    reports.summary(req.userId, preset, range),
    reports.byCategory(req.userId, range, 'expense'),
    getAccountsWithBalances(req.userId),
    listBudgetsWithUsage(req.userId),
    Transaction.find({ user: req.userId }).sort({ date: -1, _id: -1 }).limit(5)
      .populate('category', 'name icon color').populate('account', 'name').populate('toAccount', 'name').lean(),
    Transaction.countDocuments({ user: req.userId }),
  ]);
  res.json({
    range: rangeOut(range),
    summary,
    categories,
    totalBalance: accounts.reduce((s, a) => s + a.balance, 0),
    accountCount: accounts.length,
    budgetAlerts: budgets.filter((b) => b.level !== 'ok'),
    recent,
    hasTransactions: count > 0,
  });
}));

module.exports = router;
