const test = require('node:test');
const assert = require('node:assert/strict');
const { goalFields } = require('../src/controllers/goalController');

test('goal updates whitelist editable fields and cannot change account ownership', () => {
  const fields = goalFields({
    name: 'Emergency fund',
    targetAmount: 10000,
    currentAmount: 2500,
    targetDate: '2027-01-01',
    userId: 'another-account'
  });
  assert.deepEqual(Object.keys(fields), ['name', 'targetAmount', 'currentAmount', 'targetDate']);
  assert.equal(fields.userId, undefined);
});
