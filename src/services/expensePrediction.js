function linearForecast(values) {
  const points = values.map((value, index) => ({ x: index, y: value }));
  const averageX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const averageY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const numerator = points.reduce((sum, point) => sum + ((point.x - averageX) * (point.y - averageY)), 0);
  const denominator = points.reduce((sum, point) => sum + ((point.x - averageX) ** 2), 0);
  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = averageY - slope * averageX;
  return Math.max(0, intercept + slope * values.length);
}

function meanAbsoluteError(actual, predicted) {
  if (!actual.length) return null;
  return actual.reduce((sum, value, index) => sum + Math.abs(value - predicted[index]), 0) / actual.length;
}

function forecast(values) {
  const activeMonths = values.filter((amount) => amount > 0).length;
  if (values.length < 3 || activeMonths < 3) {
    return {
      available: false,
      reason: 'Record expenses in at least three different months to calculate a useful estimate.'
    };
  }

  const predicted = linearForecast(values);
  const actual = [];
  const backtest = [];
  for (let index = 3; index < values.length; index += 1) {
    const estimate = linearForecast(values.slice(0, index));
    actual.push(values[index]);
    backtest.push(estimate);
  }

  const nonZeroActual = actual.filter((amount) => amount > 0);
  const percentageErrors = actual
    .map((amount, index) => amount > 0 ? Math.abs((amount - backtest[index]) / amount) : null)
    .filter((error) => error !== null);
  const mae = meanAbsoluteError(actual, backtest);

  return {
    available: true,
    method: 'Ordinary least-squares linear regression over monthly expense totals',
    predicted: Math.round(predicted * 100) / 100,
    historicalMonths: values.length,
    evaluation: {
      testMonths: actual.length,
      meanAbsoluteError: mae === null ? null : Math.round(mae * 100) / 100,
      meanAbsolutePercentageError: percentageErrors.length
        ? Math.round((percentageErrors.reduce((sum, value) => sum + value, 0) / percentageErrors.length) * 10000) / 100
        : null,
      evaluatedNonZeroMonths: nonZeroActual.length
    }
  };
}

module.exports = { forecast, linearForecast };
