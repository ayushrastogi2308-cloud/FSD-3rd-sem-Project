const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');
const { forecast } = require('../services/expensePrediction');
const { calculateGoalMetrics } = require('../services/financeCalculations');

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function lastMonths(count, from = new Date()) {
  const months = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    months.push(monthKey(new Date(from.getFullYear(), from.getMonth() - offset, 1)));
  }
  return months;
}

function calculateSeries(transactions, months) {
  const monthly = new Map(months.map((month) => [month, { month, income: 0, expenses: 0 }]));
  const categoriesByMonth = new Map();
  const allCategoryTotals = new Map();
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const transaction of transactions) {
    const month = transaction.date.slice(0, 7);
    if (transaction.type === 'income') totalIncome += transaction.amount;
    else {
      totalExpenses += transaction.amount;
      allCategoryTotals.set(transaction.category, (allCategoryTotals.get(transaction.category) || 0) + transaction.amount);
    }
    const monthEntry = monthly.get(month);
    if (!monthEntry) continue;
    if (transaction.type === 'income') monthEntry.income += transaction.amount;
    else {
      monthEntry.expenses += transaction.amount;
      if (!categoriesByMonth.has(transaction.category)) {
        categoriesByMonth.set(transaction.category, new Map(months.map((item) => [item, 0])));
      }
      const monthTotals = categoriesByMonth.get(transaction.category);
      monthTotals.set(month, monthTotals.get(month) + transaction.amount);
    }
  }

  const categories = [...allCategoryTotals.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((first, second) => second.amount - first.amount);
  const monthlyOverview = [...monthly.values()].map((item) => ({
    ...item,
    balance: item.income - item.expenses
  }));
  const expenseSeries = monthlyOverview.map((item) => item.expenses);
  const categoryPredictions = [...categoriesByMonth.entries()]
    .map(([category, values]) => ({ category, ...forecast(months.map((month) => values.get(month))) }))
    .filter((item) => item.available);

  return {
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    transactionCount: transactions.length,
    expensesByCategory: categories,
    highestSpendingCategory: categories[0] || null,
    averageMonthlyExpenses: Math.round((expenseSeries.reduce((sum, amount) => sum + amount, 0) / months.length) * 100) / 100,
    monthlyOverview,
    prediction: {
      nextMonth: forecast(expenseSeries),
      categoryPredictions,
      estimatesOnly: true
    }
  };
}

async function getAnalytics(request, response) {
  const months = lastMonths(6);
  const [transactions, budgets, goals] = await Promise.all([
    Transaction.find({ userId: request.userId }).select('type amount category date').lean(),
    Budget.find({ userId: request.userId, month: months[months.length - 1] }).lean(),
    Goal.find({ userId: request.userId }).select('name targetAmount currentAmount targetDate').lean()
  ]);
  const totals = calculateSeries(transactions, months);
  const overallBudget = budgets.find((budget) => budget.category === 'All categories');
  const categoryBudgets = budgets.filter((budget) => budget.category !== 'All categories');
  const budgetLimit = overallBudget
    ? overallBudget.amount
    : categoryBudgets.reduce((sum, budget) => sum + budget.amount, 0);
  const currentMonthSpending = overallBudget
    ? totals.monthlyOverview[totals.monthlyOverview.length - 1].expenses
    : categoryBudgets.reduce((sum, budget) => sum + transactions
      .filter((transaction) => transaction.type === 'expense'
        && transaction.date.startsWith(months[months.length - 1])
        && transaction.category === budget.category)
      .reduce((categoryTotal, transaction) => categoryTotal + transaction.amount, 0), 0);

  return response.json({
    ...totals,
    budgetUtilization: {
      month: months[months.length - 1],
      amount: budgetLimit,
      spent: currentMonthSpending,
      percent: budgetLimit ? Math.round((currentMonthSpending / budgetLimit) * 1000) / 10 : 0
    },
    savingsGoals: goals.map((goal) => ({
      ...goal,
      ...calculateGoalMetrics(goal.targetAmount, goal.currentAmount)
    }))
  });
}

module.exports = { calculateSeries, getAnalytics, lastMonths };
