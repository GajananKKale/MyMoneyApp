const mongoose = require('mongoose');
const { ACCOUNT_TYPES } = require('../constants');

const accountSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: ACCOUNT_TYPES, default: 'bank' },
    // integer paise; may be negative (e.g. a credit card)
    openingBalance: { type: Number, default: 0, validate: { validator: Number.isInteger, message: 'Must be an integer (paise)' } },
  },
  { timestamps: true }
);
accountSchema.index({ user: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Account', accountSchema);
