const EXPENSE = [
  ['Food', '🍽️', '#F59E0B', ['Groceries', 'Vegetables and fruits', 'Restaurants', 'Street food', 'Snacks', 'Tea and coffee', 'Online food orders', 'Other food expenses']],
  ['Travel and transportation', '🚗', '#3B82F6', ['Bus', 'Train', 'Metro', 'Auto', 'Taxi', 'Cab services', 'Fuel', 'Vehicle maintenance', 'Parking', 'Flights', 'Hotels', 'Other travel expenses']],
  ['Shopping', '🛍️', '#A855F7', ['Clothes', 'Shoes', 'Electronics', 'Mobile accessories', 'Home shopping', 'Online shopping', 'Personal accessories', 'Other shopping']],
  ['Housing', '🏠', '#14B8A6', ['Rent', 'Electricity', 'Water', 'Gas', 'Internet', 'Mobile recharge', 'Maintenance', 'Furniture', 'Repairs']],
  ['Health', '💊', '#EF4444', ['Doctor', 'Medicines', 'Hospital', 'Dental', 'Medical tests', 'Gym', 'Fitness', 'Health insurance']],
  ['Education', '📚', '#6366F1', ['Books', 'Courses', 'Tuition', 'Online learning', 'Certifications']],
  ['Entertainment', '🎬', '#EC4899', ['Movies', 'OTT subscriptions', 'Games', 'Events', 'Hobbies', 'Outings']],
  ['Family', '👨‍👩‍👧', '#F97316', ['Parents', 'Family support', 'Gifts', 'Children', 'Celebrations']],
  ['Financial', '🏦', '#64748B', ['Loan EMI', 'Credit card payments', 'Bank charges', 'Insurance', 'Interest', 'Taxes']],
  ['Lifestyle', '💅', '#D946EF', ['Salon', 'Personal care', 'Travel holidays', 'Fashion', 'Other lifestyle expenses']],
  ['Other', '📦', '#94A3B8', ['Donations', 'Charity', 'Pets', 'Unexpected expenses', 'Miscellaneous']],
];

const INCOME = [
  ['Salary', '💼'], ['Business income', '🏢'], ['Freelancing', '💻'], ['Consulting', '🧑‍💼'],
  ['Rental income', '🏘️'], ['Bank interest', '🏦'], ['Dividends', '📈'], ['Investment returns', '💹'],
  ['Bonuses', '🎁'], ['Incentives', '🏆'], ['Commission', '🤝'], ['Gifts received', '🎉'],
  ['Refunds', '↩️'], ['Reimbursements', '🧾'], ['Side income', '💡'], ['Other income', '💰'],
];

const INCOME_COLORS = ['#22C55E', '#10B981', '#14B8A6', '#06B6D4', '#3B82F6', '#6366F1', '#84CC16', '#F59E0B'];

function buildDefaultCategories(userId) {
  const expense = EXPENSE.map(([name, icon, color, subcategories]) => ({
    user: userId, type: 'expense', name, icon, color, subcategories, isDefault: true,
  }));
  const income = INCOME.map(([name, icon], i) => ({
    user: userId, type: 'income', name, icon, color: INCOME_COLORS[i % INCOME_COLORS.length], subcategories: [], isDefault: true,
  }));
  return [...expense, ...income];
}

module.exports = { buildDefaultCategories };
