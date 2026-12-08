const express = require('express');
const authenticate = require('../middleware/authenticate');
const {
  createTransaction,
  deleteTransaction,
  exportTransactions,
  listTransactions,
  updateTransaction
} = require('../controllers/transactionController');

const router = express.Router();
router.use(authenticate);
router.get('/export.csv', exportTransactions);
router.get('/', listTransactions);
router.post('/', createTransaction);
router.put('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

module.exports = router;
