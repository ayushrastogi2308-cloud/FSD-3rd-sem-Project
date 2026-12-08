const express = require('express');
const authenticate = require('../middleware/authenticate');
const {
  createSetuConsent,
  getStatus,
  importSetuTransactions,
  listSetuConsents
} = require('../controllers/integrationController');

const router = express.Router();
router.use(authenticate);
router.get('/setu/status', getStatus);
router.get('/setu/consents', listSetuConsents);
router.post('/setu/consents', createSetuConsent);
router.post('/setu/consents/:consentId/import', importSetuTransactions);

module.exports = router;
