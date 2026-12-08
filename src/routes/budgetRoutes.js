const express = require('express');
const authenticate = require('../middleware/authenticate');
const { deleteBudget, listBudgets, saveBudget } = require('../controllers/budgetController');

const router = express.Router();
router.use(authenticate);
router.get('/', listBudgets);
router.post('/', saveBudget);
router.delete('/:id', deleteBudget);

module.exports = router;
