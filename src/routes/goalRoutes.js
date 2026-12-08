const express = require('express');
const authenticate = require('../middleware/authenticate');
const { createGoal, deleteGoal, listGoals, updateGoal } = require('../controllers/goalController');

const router = express.Router();
router.use(authenticate);
router.get('/', listGoals);
router.post('/', createGoal);
router.put('/:id', updateGoal);
router.delete('/:id', deleteGoal);

module.exports = router;
