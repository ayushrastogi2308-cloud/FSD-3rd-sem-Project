const Transaction = require('../models/Transaction');
const { isValidDate, validateTransaction } = require('../utils/validation');
const { categories } = require('../config/categories');

function transactionFields(input) {
  return {
    type: input.type,
    amount: input.amount,
    category: input.category,
    date: input.date,
    description: input.description
  };
}

function buildFilters(query, userId) {
  const filter = { userId };
  if (query.type && ['income', 'expense'].includes(query.type)) filter.type = query.type;
  if (query.category) filter.category = query.category;
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = query.from;
    if (query.to) filter.date.$lte = query.to;
  }
  if (query.q && query.q.trim()) {
    const text = query.q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.description = { $regex: text, $options: 'i' };
  }
  return filter;
}

function validateFilters(query) {
  for (const key of ['type', 'category', 'q', 'from', 'to']) {
    if (query[key] !== undefined && typeof query[key] !== 'string') {
      return `The ${key} filter must be a single text value.`;
    }
  }
  if (query.type && !['income', 'expense'].includes(query.type)) return 'Type filter must be income or expense.';
  if (query.category && !categories.includes(query.category)) {
    return 'Choose a valid transaction category.';
  }
  if (query.from && !isValidDate(query.from)) return 'From date must use YYYY-MM-DD format.';
  if (query.to && !isValidDate(query.to)) return 'To date must use YYYY-MM-DD format.';
  if (query.from && query.to && query.from > query.to) return 'From date cannot be after to date.';
  if (query.q && query.q.length > 100) return 'Search text must be 100 characters or fewer.';
  return null;
}

async function listTransactions(request, response) {
  const validationError = validateFilters(request.query);
  if (validationError) return response.status(400).json({ message: validationError });
  const transactions = await Transaction.find(buildFilters(request.query, request.userId))
    .sort({ date: -1, createdAt: -1 })
    .lean();
  return response.json(transactions);
}

async function createTransaction(request, response) {
  const validationError = validateTransaction(request.body);
  if (validationError) return response.status(400).json({ message: validationError });

  const transaction = await Transaction.create({
    ...transactionFields(request.body),
    description: request.body.description.trim(),
    userId: request.userId,
    source: 'manual'
  });
  return response.status(201).json(transaction);
}

async function updateTransaction(request, response) {
  const validationError = validateTransaction(request.body);
  if (validationError) return response.status(400).json({ message: validationError });

  const transaction = await Transaction.findOneAndUpdate(
    { _id: request.params.id, userId: request.userId },
    { ...transactionFields(request.body), description: request.body.description.trim() },
    { new: true, runValidators: true }
  );
  if (!transaction) return response.status(404).json({ message: 'Transaction not found.' });
  return response.json(transaction);
}

async function deleteTransaction(request, response) {
  const transaction = await Transaction.findOneAndDelete({ _id: request.params.id, userId: request.userId });
  if (!transaction) return response.status(404).json({ message: 'Transaction not found.' });
  return response.status(204).end();
}

function escapeCsv(value) {
  let text = String(value ?? '');
  if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

async function exportTransactions(request, response) {
  const validationError = validateFilters(request.query);
  if (validationError) return response.status(400).json({ message: validationError });
  const transactions = await Transaction.find(buildFilters(request.query, request.userId))
    .sort({ date: -1, createdAt: -1 })
    .lean();
  const lines = [
    ['Date', 'Category', 'Type', 'Description', 'Amount'].map(escapeCsv).join(','),
    ...transactions.map((transaction) => [
      transaction.date,
      transaction.category,
      transaction.type,
      transaction.description,
      transaction.amount
    ].map(escapeCsv).join(','))
  ];

  response.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="transactions.csv"',
    'Cache-Control': 'no-store'
  });
  return response.send(`\uFEFF${lines.join('\r\n')}`);
}

module.exports = {
  buildFilters,
  createTransaction,
  deleteTransaction,
  exportTransactions,
  escapeCsv,
  listTransactions,
  transactionFields,
  updateTransaction,
  validateFilters
};
