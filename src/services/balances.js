const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');

/**
 * balance = opening + income - expense - transfers out + transfers in
 * Transfers move money between your own accounts, so they never count as income or expense.
 */
async function getAccountsWithBalances(userId) {
  const uid = new mongoose.Types.ObjectId(userId);
  const [accounts, flows, incoming] = await Promise.all([
    Account.find({ user: uid }).sort({ createdAt: 1 }).lean(),
    Transaction.aggregate([
      { $match: { user: uid } },
      { $group: { _id: { account: '$account', type: '$type' }, total: { $sum: '$amount' } } },
    ]),
    Transaction.aggregate([
      { $match: { user: uid, type: 'transfer', toAccount: { $ne: null } } },
      { $group: { _id: '$toAccount', total: { $sum: '$amount' } } },
    ]),
  ]);

  const delta = new Map();
  const add = (id, v) => delta.set(String(id), (delta.get(String(id)) || 0) + v);
  for (const f of flows) {
    if (f._id.type === 'income') add(f._id.account, f.total);
    else add(f._id.account, -f.total); // expense and transfer-out both reduce the account
  }
  for (const i of incoming) add(i._id, i.total);

  return accounts.map((a) => ({ ...a, balance: a.openingBalance + (delta.get(String(a._id)) || 0) }));
}

module.exports = { getAccountsWithBalances };
