const test = require('node:test');
const assert = require('node:assert/strict');
const { escapeCsv, transactionFields, validateFilters } = require('../src/controllers/transactionController');

test('CSV fields are quoted, escaped, and protected from spreadsheet formulas', () => {
  assert.equal(escapeCsv('Lunch, "campus"'), '"Lunch, ""campus"""');
  assert.equal(escapeCsv('=HYPERLINK("https://example.com")'), `"'=HYPERLINK(""https://example.com"")"`);
  assert.equal(escapeCsv('  =1+1'), '"\'  =1+1"');
  assert.equal(escapeCsv(-50), '"-50"');
});

test('transaction filters reject invalid dates and reversed ranges', () => {
  assert.equal(validateFilters({ from: '2026-02-30' }), 'From date must use YYYY-MM-DD format.');
  assert.equal(validateFilters({ from: '2026-11-02', to: '2026-11-01' }), 'From date cannot be after to date.');
  assert.equal(validateFilters({ q: ['one', 'two'] }), 'The q filter must be a single text value.');
});

test('transaction updates whitelist editable fields and cannot change ownership metadata', () => {
  const fields = transactionFields({
    type: 'expense',
    amount: 25,
    category: 'Food',
    date: '2026-10-04',
    description: 'Lunch',
    userId: 'another-account',
    source: 'imported',
    externalId: 'forged-id'
  });
  assert.deepEqual(Object.keys(fields), ['type', 'amount', 'category', 'date', 'description']);
  assert.equal(fields.userId, undefined);
});
