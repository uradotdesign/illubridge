const mongoose = require('mongoose');

const SvgSchema = new mongoose.Schema({
  svg: { type: String, required: true },
  key: { type: String, unique: true, sparse: true, immutable: true },
  title: { type: String, trim: true, maxlength: 80, default: 'Untitled illustration' },
  description: { type: String, trim: true, maxlength: 300, default: '' },
  category: { type: String, trim: true, maxlength: 32, default: 'Other' },
  tags: [{ type: String, trim: true, lowercase: true, maxlength: 32 }],
  credit: { type: String, trim: true, maxlength: 100, default: '' },
  license: { type: String, trim: true, maxlength: 100, default: '' },
}, { timestamps: true });

SvgSchema.index({ category: 1, _id: 1 });
SvgSchema.index({ title: 1, _id: 1 }, { collation: { locale: 'en', strength: 2 } });
module.exports = mongoose.model('svg', SvgSchema);
