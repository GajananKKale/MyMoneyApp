const Category = require('../models/Category');
const Account = require('../models/Account');
const { buildDefaultCategories } = require('./defaultCategories');

/** New users get the full category list and two starter accounts. */
async function seedUserDefaults(userId) {
  await Category.insertMany(buildDefaultCategories(userId));
  await Account.insertMany([
    { user: userId, name: 'Cash', type: 'cash', openingBalance: 0 },
    { user: userId, name: 'Bank Account', type: 'bank', openingBalance: 0 },
  ]);
}

module.exports = { seedUserDefaults };
