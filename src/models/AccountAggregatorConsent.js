const mongoose = require('mongoose');

const accountAggregatorConsentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  providerConsentId: {
    type: String,
    required: true
  },
  status: {
    type: String,
    default: 'created'
  }
}, { timestamps: true });

accountAggregatorConsentSchema.index({ userId: 1, providerConsentId: 1 }, { unique: true });

module.exports = mongoose.model('AccountAggregatorConsent', accountAggregatorConsentSchema);
