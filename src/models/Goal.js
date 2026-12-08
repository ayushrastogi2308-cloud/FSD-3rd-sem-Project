const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80
  },
  targetAmount: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000000000
  },
  currentAmount: {
    type: Number,
    default: 0,
    min: 0,
    max: 1000000000
  },
  targetDate: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/
  }
}, { timestamps: true });

module.exports = mongoose.model('Goal', goalSchema);
