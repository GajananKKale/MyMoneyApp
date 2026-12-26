const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Category = require('../models/Category');
const Budget = require('../models/Budget');
const { paiseToString } = require('../utils/money');
const { csvCell } = require('../utils/csv');
const { IST_MS } = require('../utils/dateRanges');

const router = express.Router();

const istString = (d) => new Date(d.getTime() + IST_MS).toISOString().replace('T', ' ').slice(0, 19);

router.get('/export.csv', asyncHandler(async (req, res) => {
  const txs = await Transaction.find({ user: req.userId }).sort({ date: -1 })
    .populate('category', 'name').populate('account', 'name').populate('toAccount', 'name').lean();
  const header = ['Date (IST)', 'Type', 'Amount (INR)', 'Category', 'Subcategory', 'Account', 'To account', 'Merchant', 'Description', 'Payment method', 'Tags', 'Notes'];
  const rows = txs.map((t) => [
    istString(t.date), t.type, paiseToString(t.amount), t.category ? t.category.name : '', t.subcategory,
    t.account ? t.account.name : '', t.toAccount ? t.toAccount.name : '', t.merchant, t.description,
    t.paymentMethod, (t.tags || []).join('; '), t.notes,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  res.set('Content-Type', 'text/csv; charset=utf-8').send(csv);
}));

router.get('/backup', asyncHandler(async (req, res) => {
  const [accounts, categories, transactions, budgets] = await Promise.all([
    Account.find({ user: req.userId }).lean(),
    Category.find({ user: req.userId }).lean(),
    Transaction.find({ user: req.userId }).lean(),
    Budget.find({ user: req.userId }).lean(),
  ]);
  res.set('Content-Disposition', 'attachment; filename="mymoney-backup.json"');
  res.json({ version: 1, exportedAt: new Date(), amountsAreInPaise: true, accounts, categories, transactions, budgets });
}));

module.exports = router;
