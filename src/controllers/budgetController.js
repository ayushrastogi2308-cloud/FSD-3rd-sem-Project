const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { categories } = require('../config/categories');
const { calculateBudgetMetrics } = require('../services/financeCalculations');
const { validateMonth } = require('../utils/validation');

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function listBudgets(request, response) {
  const month = request.query.month || currentMonth();
  if (!validateMonth(month)) return response.status(400).json({ message: 'Month must use YYYY-MM format.' });

  const [budgets, expenses] = await Promise.all([
    Budget.find({ userId: request.userId, month }).sort({ category: 1 }).lean(),
    Transaction.find({ userId: request.userId, type: 'expense', date: { $regex: `^${month}` } }).lean()
  ]);
  const spentByCategory = new Map();
  let totalSpent = 0;
  for (const transaction of expenses) {
    totalSpent += transaction.amount;
    spentByCategory.set(transaction.category, (spentByCategory.get(transaction.category) || 0) + transaction.amount);
  }

  const results = budgets.map((budget) => {
    const spent = budget.category === 'All categories'
      ? totalSpent
      : spentByCategory.get(budget.category) || 0;
    return {
      ...budget,
      ...calculateBudgetMetrics(budget.amount, spent)
    };
  });
  const overall = budgets.find((budget) => budget.category === 'All categories');
  const categoryBudgets = budgets.filter((budget) => budget.category !== 'All categories');
  const trackedLimit = overall ? overall.amount : categoryBudgets.reduce((sum, budget) => sum + budget.amount, 0);
  const trackedSpending = overall
    ? totalSpent
    : categoryBudgets.reduce((sum, budget) => sum + (spentByCategory.get(budget.category) || 0), 0);

  return response.json({
    month,
    budgets: results,
    totalBudget: trackedLimit,
    totalSpending: totalSpent,
    budgetedSpending: trackedSpending,
    remaining: trackedLimit - trackedSpending,
    utilization: trackedLimit ? Math.round((trackedSpending / trackedLimit) * 1000) / 10 : 0,
    categories
  });
}

async function saveBudget(request, response) {
  const { month, category, amount } = request.body || {};
  if (!validateMonth(month)) return response.status(400).json({ message: 'Month must use YYYY-MM format.' });
  if (!['All categories', ...categories].includes(category)) {
    return response.status(400).json({ message: 'Choose a valid budget category.' });
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    return response.status(400).json({ message: 'Budget must be a positive number no greater than 1,000,000,000.' });
  }

  const budget = await Budget.findOneAndUpdate(
    { userId: request.userId, month, category },
    { $set: { amount } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return response.status(200).json(budget);
}

async function deleteBudget(request, response) {
  const budget = await Budget.findOneAndDelete({ _id: request.params.id, userId: request.userId });
  if (!budget) return response.status(404).json({ message: 'Budget not found.' });
  return response.status(204).end();
}

module.exports = { deleteBudget, listBudgets, saveBudget };
