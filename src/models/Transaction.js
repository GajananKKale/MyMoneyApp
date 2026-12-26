const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('../constants');

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    // integer paise, always positive. `type` decides the direction.
    amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'Must be an integer (paise)' } },
    date: { type: Date, required: true, default: Date.now },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    subcategory: { type: String, trim: true, maxlength: 60, default: '' },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    toAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
    merchant: { type: String, trim: true, maxlength: 100, default: '' },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    tags: { type: [{ type: String, trim: true, maxlength: 30 }], default: [] },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'other' },
  },
  { timestamps: true }
);
transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1, date: -1 });
transactionSchema.index({ user: 1, account: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
