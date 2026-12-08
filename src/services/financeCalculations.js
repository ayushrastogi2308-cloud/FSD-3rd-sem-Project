function calculateBudgetMetrics(limit, spent) {
  const utilization = limit > 0 ? (spent / limit) * 100 : 0;
  return {
    spent,
    remaining: limit - spent,
    utilization: Math.round(utilization * 10) / 10,
    alert: utilization >= 100 ? 'exceeded' : utilization >= 80 ? 'warning' : 'normal'
  };
}

function calculateGoalMetrics(targetAmount, currentAmount) {
  return {
    remaining: Math.max(0, targetAmount - currentAmount),
    progress: Math.min(100, Math.round((currentAmount / targetAmount) * 1000) / 10)
  };
}

module.exports = { calculateBudgetMetrics, calculateGoalMetrics };
