const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const D = require('../utils/dateRanges');

const oid = (id) => new mongoose.Types.ObjectId(id);

function dateMatch(range) {
  const m = {};
  if (range && range.from) m.$gte = range.from;
  if (range && range.to) m.$lt = range.to;
  return Object.keys(m).length ? { date: m } : {};
}

/** Income / expense totals. Transfers are excluded on purpose. */
async function totals(userId, range) {
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), type: { $in: ['income', 'expense'] }, ...dateMatch(range) } },
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const get = (t) => rows.find((r) => r._id === t) || { total: 0, count: 0 };
  const income = get('income').total;
  const expense = get('expense').total;
  return { income, expense, savings: income - expense, incomeCount: get('income').count, expenseCount: get('expense').count };
}

async function byCategory(userId, range, type = 'expense') {
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), type, category: { $ne: null }, ...dateMatch(range) } },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  const cats = await Category.find({ _id: { $in: rows.map((r) => r._id) } }).lean();
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  const grand = rows.reduce((s, r) => s + r.total, 0);
  return rows.map((r) => {
    const c = byId.get(String(r._id)) || {};
    return {
      categoryId: r._id,
      name: c.name || 'Deleted category',
      icon: c.icon || '📦',
      color: c.color || '#94A3B8',
      total: r.total,
      count: r.count,
      percent: grand > 0 ? Math.round((r.total / grand) * 1000) / 10 : 0,
    };
  });
}

async function firstTransactionDate(userId) {
  const t = await Transaction.findOne({ user: oid(userId) }).sort({ date: 1 }).select('date').lean();
  return t ? t.date : null;
}

function pctChange(cur, prev) {
  return prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null; // null = nothing to compare with
}

async function summary(userId, preset, range, now = new Date()) {
  const cur = await totals(userId, range);
  const prevRange = D.getPreviousRange(preset, range);
  const prev = prevRange ? await totals(userId, prevRange) : null;

  // days used for the daily average: only days that have already happened
  let from = range.from;
  if (!from) from = (await firstTransactionDate(userId)) || now;
  const tomorrow = new Date(D.startOfDayIST(now).getTime() + D.DAY);
  const end = range.to && range.to < tomorrow ? range.to : tomorrow;
  const days = Math.max(1, Math.ceil((end.getTime() - D.startOfDayIST(from).getTime()) / D.DAY));

  const cats = await byCategory(userId, range, 'expense');

  return {
    ...cur,
    savingsRate: cur.income > 0 ? Math.round((cur.savings / cur.income) * 1000) / 10 : null,
    days,
    dailyAverageExpense: Math.round(cur.expense / days),
    topCategory: cats[0] || null,
    previous: prev,
    change: prev
      ? { income: pctChange(cur.income, prev.income), expense: pctChange(cur.expense, prev.expense), savings: pctChange(cur.savings, prev.savings) }
      : null,
  };
}

async function trend(userId, range, granularity = 'auto', now = new Date()) {
  let from = range.from;
  if (!from) from = (await firstTransactionDate(userId)) || now;
  const tomorrow = new Date(D.startOfDayIST(now).getTime() + D.DAY);
  const to = range.to && range.to < tomorrow ? range.to : tomorrow;

  let g = granularity;
  if (g === 'auto') g = (to.getTime() - from.getTime()) / D.DAY <= 62 ? 'day' : 'month';

  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), type: { $in: ['income', 'expense'] }, date: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: {
          k: { $dateToString: { format: g === 'day' ? '%Y-%m-%d' : '%Y-%m', date: '$date', timezone: 'Asia/Kolkata' } },
          t: '$type',
        },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const map = new Map();
  for (const r of rows) {
    const e = map.get(r._id.k) || { income: 0, expense: 0 };
    e[r._id.t] = r.total;
    map.set(r._id.k, e);
  }
  const keys = D.bucketKeys(from, to, g);
  return {
    granularity: g,
    points: keys.map((key) => {
      const e = map.get(key) || { income: 0, expense: 0 };
      return { key, income: e.income, expense: e.expense, savings: e.income - e.expense };
    }),
  };
}

module.exports = { totals, byCategory, summary, trend };
