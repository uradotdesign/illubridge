const mongoose = require('mongoose');
const SvgSchema = new mongoose.Schema({
  svg: { type: String, required: true },
});

module.exports = mongoose.model('svg', SvgSchema);
