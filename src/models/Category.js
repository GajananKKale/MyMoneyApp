const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['expense', 'income'], required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: '📦', maxlength: 8 },
    color: { type: String, default: '#94A3B8', match: /^#[0-9a-fA-F]{6}$/ },
    subcategories: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
categorySchema.index({ user: 1, type: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
