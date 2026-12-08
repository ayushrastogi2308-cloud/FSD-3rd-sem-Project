const test = require('node:test');
const assert = require('node:assert/strict');
const { forecast, linearForecast } = require('../src/services/expensePrediction');

test('linear regression predicts the next value for a steadily rising series', () => {
  assert.equal(linearForecast([100, 200, 300, 400]), 500);
});

test('forecast reports unavailable when fewer than three months have expenses', () => {
  const result = forecast([0, 100, 0, 200, 0, 0]);
  assert.equal(result.available, false);
  assert.match(result.reason, /three different months/);
});

test('forecast returns an estimate and walk-forward error metrics with sufficient history', () => {
  const result = forecast([100, 200, 300, 400, 500, 600]);
  assert.equal(result.available, true);
  assert.equal(result.predicted, 700);
  assert.equal(result.evaluation.testMonths, 3);
  assert.equal(result.evaluation.meanAbsoluteError, 0);
  assert.equal(result.evaluation.meanAbsolutePercentageError, 0);
});

test('linear regression does not predict negative expenses', () => {
  assert.equal(linearForecast([300, 200, 100]), 0);
});
