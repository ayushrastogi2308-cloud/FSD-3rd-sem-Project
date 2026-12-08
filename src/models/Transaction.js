const mongoose = require('mongoose');
const { categories } = require('../config/categories');

const transactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000000000
  },
  category: {
    type: String,
    enum: categories,
    required: true
  },
  date: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },
  source: {
    type: String,
    enum: ['manual', 'sample', 'imported'],
    default: 'manual'
  },
  externalId: {
    type: String,
    default: undefined
  }
}, { timestamps: true });

transactionSchema.index(
  { userId: 1, externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } }
);

module.exports = mongoose.model('Transaction', transactionSchema);
