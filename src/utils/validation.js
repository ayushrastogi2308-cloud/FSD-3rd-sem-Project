const { categories } = require('../config/categories');

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateTransaction(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Send transaction details as a JSON object.';
  }
  if (!['income', 'expense'].includes(input.type)) return 'Choose income or expense as the transaction type.';
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 1000000000) {
    return 'Amount must be a positive number no greater than 1,000,000,000.';
  }
  if (!categories.includes(input.category)) return 'Choose a valid transaction category.';
  if (!isValidDate(input.date)) return 'Enter a valid date in YYYY-MM-DD format.';
  if (typeof input.description !== 'string' || !input.description.trim() || input.description.trim().length > 120) {
    return 'Description is required and must be 120 characters or fewer.';
  }
  return null;
}

function validateMonth(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

module.exports = { isValidDate, validateTransaction, validateMonth };
