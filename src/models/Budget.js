const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // null category = overall budget for all expenses
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    period: { type: String, enum: ['monthly', 'weekly', 'custom'], default: 'monthly' },
    amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'Must be an integer (paise)' } },
    startDate: { type: Date, default: null }, // custom only
    endDate: { type: Date, default: null }, // custom only (inclusive day)
  },
  { timestamps: true }
);

module.exports = mongoose.model('Budget', budgetSchema);
