const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidDate, validateTransaction, validateMonth } = require('../src/utils/validation');

const validTransaction = {
  type: 'expense',
  amount: 125.5,
  category: 'Food',
  date: '2026-10-04',
  description: 'Lunch'
};

test('accepts a valid transaction and rejects invalid transaction fields', () => {
  assert.equal(validateTransaction(validTransaction), null);
  assert.match(validateTransaction({ ...validTransaction, amount: -1 }), /positive number/);
  assert.match(validateTransaction({ ...validTransaction, date: '2026-02-30' }), /valid date/);
  assert.match(validateTransaction({ ...validTransaction, category: 'Unknown' }), /valid transaction category/);
});

test('validates calendar dates and year-month values', () => {
  assert.equal(isValidDate('2024-02-29'), true);
  assert.equal(isValidDate('2025-02-29'), false);
  assert.equal(validateMonth('2026-11'), true);
  assert.equal(validateMonth('2026-13'), false);
});
