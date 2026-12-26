const express = require('express');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { assertId } = require('../utils/validators');
const schemas = require('../schemas');
const { getAccountsWithBalances } = require('../services/balances');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const accounts = await getAccountsWithBalances(req.userId);
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  res.json({ accounts, totalBalance });
}));

router.post('/', asyncHandler(async (req, res) => {
  const d = schemas.account.parse(req.body);
  const acc = await Account.create({ ...d, user: req.userId });
  res.status(201).json({ account: acc });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const d = schemas.account.parse(req.body);
  const acc = await Account.findOneAndUpdate({ _id: req.params.id, user: req.userId }, d, { new: true, runValidators: true });
  if (!acc) throw new HttpError(404, 'Account not found');
  res.json({ account: acc });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const used = await Transaction.exists({ user: req.userId, $or: [{ account: req.params.id }, { toAccount: req.params.id }] });
  if (used) throw new HttpError(409, 'This account has transactions. Move or delete them first.');
  const acc = await Account.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!acc) throw new HttpError(404, 'Account not found');
  res.json({ ok: true });
}));

module.exports = router;
