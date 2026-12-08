const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateBudgetMetrics, calculateGoalMetrics } = require('../src/services/financeCalculations');

test('budget warnings begin at 80 percent and exceeded begins at 100 percent', () => {
  assert.equal(calculateBudgetMetrics(1000, 799).alert, 'normal');
  assert.equal(calculateBudgetMetrics(1000, 800).alert, 'warning');
  assert.equal(calculateBudgetMetrics(1000, 1000).alert, 'exceeded');
  assert.deepEqual(calculateBudgetMetrics(1000, 800), {
    spent: 800,
    remaining: 200,
    utilization: 80,
    alert: 'warning'
  });
});

test('goal progress is capped and remaining amount cannot become negative', () => {
  assert.deepEqual(calculateGoalMetrics(1000, 250), { remaining: 750, progress: 25 });
  assert.deepEqual(calculateGoalMetrics(1000, 1200), { remaining: 0, progress: 100 });
});
