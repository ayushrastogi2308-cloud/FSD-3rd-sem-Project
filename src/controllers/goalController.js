const Goal = require('../models/Goal');
const { isValidDate } = require('../utils/validation');
const { calculateGoalMetrics } = require('../services/financeCalculations');

function goalFields(input) {
  return {
    name: input.name,
    targetAmount: input.targetAmount,
    currentAmount: input.currentAmount,
    targetDate: input.targetDate
  };
}

function validateGoal(input) {
  if (!input || typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 80) {
    return 'Goal name must be between 2 and 80 characters.';
  }
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) return 'Target amount must be greater than 0.';
  if (!Number.isFinite(input.currentAmount) || input.currentAmount < 0) return 'Current savings cannot be negative.';
  if (!isValidDate(input.targetDate)) return 'Enter a valid target date in YYYY-MM-DD format.';
  return null;
}

function withProgress(goal) {
  return {
    ...goal,
    ...calculateGoalMetrics(goal.targetAmount, goal.currentAmount)
  };
}

async function listGoals(request, response) {
  const goals = await Goal.find({ userId: request.userId }).sort({ targetDate: 1 }).lean();
  return response.json(goals.map(withProgress));
}

async function createGoal(request, response) {
  const validationError = validateGoal(request.body);
  if (validationError) return response.status(400).json({ message: validationError });
  const goal = await Goal.create({ ...goalFields(request.body), name: request.body.name.trim(), userId: request.userId });
  return response.status(201).json(withProgress(goal.toObject()));
}

async function updateGoal(request, response) {
  const validationError = validateGoal(request.body);
  if (validationError) return response.status(400).json({ message: validationError });
  const goal = await Goal.findOneAndUpdate(
    { _id: request.params.id, userId: request.userId },
    { ...goalFields(request.body), name: request.body.name.trim() },
    { new: true, runValidators: true }
  ).lean();
  if (!goal) return response.status(404).json({ message: 'Savings goal not found.' });
  return response.json(withProgress(goal));
}

async function deleteGoal(request, response) {
  const goal = await Goal.findOneAndDelete({ _id: request.params.id, userId: request.userId });
  if (!goal) return response.status(404).json({ message: 'Savings goal not found.' });
  return response.status(204).end();
}

module.exports = { createGoal, deleteGoal, goalFields, listGoals, updateGoal };
