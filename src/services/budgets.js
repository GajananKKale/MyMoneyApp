const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const D = require('../utils/dateRanges');

const { LEVELS, levelFor } = require('../utils/budgetLevels');

function rangeForBudget(b, now = new Date()) {
  if (b.period === 'weekly') return D.getRange('this_week', {}, now);
  if (b.period === 'custom' && b.startDate && b.endDate) {
    // dates come from the app as YYYY-MM-DD; treat them as whole IST days
    return { from: D.startOfDayIST(b.startDate), to: new Date(D.startOfDayIST(b.endDate).getTime() + D.DAY), label: 'Custom' };
  }
  return D.getRange('this_month', {}, now);
}

async function spentFor(userId, budget, range) {
  const match = { user: new mongoose.Types.ObjectId(userId), type: 'expense', date: { $gte: range.from, $lt: range.to } };
  if (budget.category) match.category = budget.category._id || budget.category;
  const r = await Transaction.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
  return r.length ? r[0].total : 0;
}

async function listBudgetsWithUsage(userId, now = new Date()) {
  const budgets = await Budget.find({ user: userId }).populate('category', 'name icon color').sort({ createdAt: 1 }).lean();
  return Promise.all(
    budgets.map(async (b) => {
      const range = rangeForBudget(b, now);
      const spent = await spentFor(userId, b, range);
      const percent = Math.round((spent / b.amount) * 1000) / 10;
      return {
        ...b,
        range: { from: range.from, to: range.to },
        spent,
        remaining: b.amount - spent,
        percent,
        level: levelFor(percent),
      };
    })
  );
}

/**
 * After a new expense, tell the user about every budget that just crossed
 * 50%, 75%, 90% or 100%.
 */
async function alertsAfterExpense(userId, tx, now = new Date()) {
  const budgets = await Budget.find({ user: userId, $or: [{ category: null }, { category: tx.category }] })
    .populate('category', 'name')
    .lean();
  const alerts = [];
  for (const b of budgets) {
    const range = rangeForBudget(b, now);
    if (tx.date < range.from || tx.date >= range.to) continue; // outside this budget's period
    const spent = await spentFor(userId, b, range);
    const before = levelFor(((spent - tx.amount) / b.amount) * 100);
    const after = levelFor((spent / b.amount) * 100);
    if (LEVELS.indexOf(after) > LEVELS.indexOf(before)) {
      alerts.push({
        budgetId: b._id,
        name: b.category ? b.category.name : 'Overall budget',
        percent: Math.round((spent / b.amount) * 1000) / 10,
        level: after,
        spent,
        amount: b.amount,
      });
    }
  }
  return alerts;
}

module.exports = { listBudgetsWithUsage, alertsAfterExpense, levelFor, LEVELS };
