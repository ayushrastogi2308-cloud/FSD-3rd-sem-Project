const categories = ['Food', 'Travel', 'Education', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Other'];
const views = new Set(['dashboard', 'transactions', 'transactionForm', 'budgets', 'goals', 'analytics', 'integration']);
const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2
});

let accessToken = sessionStorage.getItem('financeToken');
let currentUser = null;
let analytics = null;
let visibleTransactions = [];
let currentFilters = {};
const charts = {};

function formatMoney(value) {
  return moneyFormatter.format(Number(value) || 0);
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function setError(message) {
  document.querySelector('#errorMessage').textContent = message;
  document.querySelector('#errorBanner').hidden = !message;
}

function setAuthMessage(message, isError = true) {
  const element = document.querySelector('#authMessage');
  element.textContent = message;
  element.className = `form-message${isError ? ' is-error' : ''}`;
}

function resetPrivateData() {
  analytics = null;
  visibleTransactions = [];
  currentFilters = {};
  Object.values(charts).forEach((chart) => chart.destroy());
  for (const chartId of Object.keys(charts)) delete charts[chartId];

  document.querySelector('#balanceValue').textContent = '—';
  document.querySelector('#incomeValue').textContent = '—';
  document.querySelector('#expensesValue').textContent = '—';
  document.querySelector('#transactionTotal').textContent = '—';
  document.querySelector('#transactionCount').textContent = '0 records';
  document.querySelector('#recentTransactions').innerHTML = '<tr><td class="empty-row" colspan="3">No transactions loaded.</td></tr>';
  document.querySelector('#transactionRows').innerHTML = '<tr><td class="empty-row" colspan="7">No transactions loaded.</td></tr>';
  document.querySelector('#categoryLegend').innerHTML = '';
  document.querySelector('#monthlyOverview').innerHTML = '';
  document.querySelector('#dashboardBudgets').innerHTML = '';
  document.querySelector('#dashboardPrediction').textContent = '';
  document.querySelector('#budgetSummary').innerHTML = '';
  document.querySelector('#budgetList').innerHTML = '';
  document.querySelector('#goalList').innerHTML = '';
  document.querySelector('#highestCategory').textContent = '—';
  document.querySelector('#averageExpenses').textContent = '—';
  document.querySelector('#budgetUtilization').textContent = '—';
  document.querySelector('#predictionSummary').textContent = '';
  document.querySelector('#predictionEvaluation').textContent = '';
  document.querySelector('#categoryPredictionList').innerHTML = '';
  document.querySelector('#setuConsentList').innerHTML = '';
  document.querySelector('#setuStatus').textContent = 'Not checked';
  document.querySelector('#setuDescription').textContent = '';
  document.querySelector('#userName').textContent = '';
  document.querySelector('#errorBanner').hidden = true;
  document.querySelector('#transactionMessage').textContent = '';
  document.querySelector('#budgetMessage').textContent = '';
  document.querySelector('#goalMessage').textContent = '';
  document.querySelector('#setuMessage').textContent = '';
  document.querySelector('#transactionFilters').reset();
  document.querySelector('#transactionForm').reset();
  document.querySelector('#goalForm').reset();
  document.querySelector('#setuConsentForm').reset();
}

async function requestJson(url, options = {}) {
  const headers = { ...options.headers };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(url, { ...options, headers });
  if (response.status === 401 && accessToken) {
    clearSession();
    throw new Error('Your session expired. Sign in again to continue.');
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.message || 'The request could not be completed.');
  }
  return response.status === 204 ? null : response.json();
}

function clearSession() {
  resetPrivateData();
  accessToken = null;
  currentUser = null;
  sessionStorage.removeItem('financeToken');
  document.querySelector('#appShell').hidden = true;
  document.querySelector('#authView').hidden = false;
}

function setAuthenticated(user, token) {
  resetPrivateData();
  currentUser = user;
  accessToken = token;
  sessionStorage.setItem('financeToken', token);
  document.querySelector('#userName').textContent = user.name;
  document.querySelector('#authView').hidden = true;
  document.querySelector('#appShell').hidden = false;
  populateCategoryOptions();
  setError('');
  loadDashboard();
}

function populateCategoryOptions() {
  const options = categories.map((category) => `<option value="${category}">${category}</option>`).join('');
  document.querySelector('#category').innerHTML = `<option value="">Select category</option>${options}`;
  document.querySelector('#categoryFilter').innerHTML = `<option value="">All categories</option>${options}`;
  document.querySelector('#budgetCategory').innerHTML = `<option value="All categories">All categories</option>${options}`;
}

function switchView(name) {
  if (!views.has(name)) return;
  document.querySelectorAll('.view-section').forEach((section) => {
    section.hidden = section.id !== `view-${name}`;
  });
  document.querySelectorAll('.nav-link').forEach((link) => {
    const active = link.dataset.view === name;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.querySelector('main').scrollIntoView({ block: 'start' });
  if (name === 'transactions') loadTransactions();
  if (name === 'budgets') loadBudgets();
  if (name === 'goals') loadGoals();
  if (name === 'analytics') loadAnalytics();
  if (name === 'integration') loadSetuStatus();
}

function renderChart(canvasId, config) {
  if (!window.Chart) return;
  if (charts[canvasId]) charts[canvasId].destroy();
  const canvas = document.querySelector(`#${canvasId}`);
  if (canvas) charts[canvasId] = new Chart(canvas, config);
}

function renderCategoryChart() {
  const entries = analytics?.expensesByCategory || [];
  document.querySelector('#categoryLegend').innerHTML = entries.length
    ? entries.map((entry) => `<li><span>${escapeHtml(entry.category)}</span><strong>${formatMoney(entry.amount)}</strong></li>`).join('')
    : '<li>No expenses recorded yet.</li>';
  renderChart('categoryChart', {
    type: 'doughnut',
    data: {
      labels: entries.map((entry) => entry.category),
      datasets: [{
        data: entries.map((entry) => entry.amount),
        backgroundColor: ['#187866', '#4b8276', '#78978a', '#98a99b', '#b4bcae', '#6b7774', '#c4c8bd', '#a88160'],
        borderColor: '#f8f9f5',
        borderWidth: 2
      }]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      cutout: '62%'
    }
  });
}

function renderMonthlyOverview(containerId) {
  const container = document.querySelector(`#${containerId}`);
  const monthly = analytics?.monthlyOverview || [];
  const maximum = Math.max(1, ...monthly.map((month) => month.expenses));
  container.innerHTML = monthly.map((month) => {
    const label = new Date(`${month.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' });
    const barWidth = month.expenses ? Math.max(1, (month.expenses / maximum) * 100) : 0;
    return `<div class="month-row"><span class="month-label">${label}</span><div class="month-track" aria-hidden="true"><div class="month-bar" style="width:${barWidth}%"></div></div><span class="month-value">${formatMoney(month.expenses)}</span></div>`;
  }).join('');
}

function renderDashboardTransactions(transactions) {
  const recent = transactions.slice(0, 5);
  document.querySelector('#recentTransactions').innerHTML = recent.length
    ? recent.map((transaction) => `
      <tr>
        <td><span class="transaction-name">${escapeHtml(transaction.description)}</span><span class="transaction-subtext">${escapeHtml(transaction.category)}</span></td>
        <td>${formatDate(transaction.date)}</td>
        <td class="${transaction.type === 'income' ? 'amount-income' : 'amount-expense'}">${transaction.type === 'income' ? '+' : '−'}${formatMoney(transaction.amount)}</td>
      </tr>`).join('')
    : '<tr><td class="empty-row" colspan="3">No transactions yet. Add your first record to get started.</td></tr>';
}

function renderDashboardBudget(budgetData) {
  const container = document.querySelector('#dashboardBudgets');
  if (!budgetData.budgets.length) {
    container.innerHTML = '<p class="empty-row">No budget set for this month.</p>';
    return;
  }
  container.innerHTML = budgetData.budgets.map((budget) => `
    <div class="compact-row">
      <span>${escapeHtml(budget.category)}<small>${formatMoney(budget.spent)} of ${formatMoney(budget.amount)}</small></span>
      <strong class="status-${budget.alert}">${budget.utilization}%</strong>
    </div>`).join('');
}

function renderPredictionSummary(prediction) {
  const element = document.querySelector('#dashboardPrediction');
  if (!prediction.available) {
    element.textContent = prediction.reason;
    return;
  }
  element.innerHTML = `<strong>${formatMoney(prediction.predicted)}</strong><span>Estimated from ${prediction.historicalMonths} monthly totals using linear regression. This is an estimate, not a guarantee.</span>`;
}

function renderDashboard() {
  if (!analytics) return;
  document.querySelector('#balanceValue').textContent = formatMoney(analytics.balance);
  document.querySelector('#incomeValue').textContent = formatMoney(analytics.totalIncome);
  document.querySelector('#expensesValue').textContent = formatMoney(analytics.totalExpenses);
  document.querySelector('#transactionTotal').textContent = analytics.transactionCount;
  renderCategoryChart();
  renderMonthlyOverview('monthlyOverview');
  renderPredictionSummary(analytics.prediction.nextMonth);
}

async function loadDashboard() {
  setError('');
  try {
    const month = currentMonth();
    const [loadedAnalytics, transactions, budgets] = await Promise.all([
      requestJson('/api/analytics'),
      requestJson('/api/transactions'),
      requestJson(`/api/budgets?month=${encodeURIComponent(month)}`)
    ]);
    analytics = loadedAnalytics;
    visibleTransactions = transactions;
    renderDashboard();
    renderDashboardTransactions(transactions);
    renderDashboardBudget(budgets);
  } catch (error) {
    setError(error.message);
    document.querySelector('#retryButton').hidden = false;
  }
}

function buildFilterQuery() {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(currentFilters)) {
    if (value) params.set(key, value);
  }
  return params.toString();
}

async function loadTransactions() {
  try {
    const query = buildFilterQuery();
    const transactions = await requestJson(`/api/transactions${query ? `?${query}` : ''}`);
    visibleTransactions = transactions;
    renderTransactionRows(transactions);
  } catch (error) {
    setError(error.message);
    document.querySelector('#retryButton').hidden = false;
  }
}

function renderTransactionRows(transactions) {
  const body = document.querySelector('#transactionRows');
  document.querySelector('#transactionCount').textContent = `${transactions.length} ${transactions.length === 1 ? 'record' : 'records'}`;
  body.innerHTML = transactions.length ? transactions.map((transaction) => `
    <tr>
      <td>${formatDate(transaction.date)}</td>
      <td><span class="transaction-name">${escapeHtml(transaction.description)}</span></td>
      <td>${escapeHtml(transaction.category)}</td>
      <td><span class="type-label">${escapeHtml(transaction.type)}</span></td>
      <td class="amount-cell ${transaction.type === 'income' ? 'amount-income' : 'amount-expense'}">${transaction.type === 'income' ? '+' : '−'}${formatMoney(transaction.amount)}</td>
      <td><span class="source-label">${escapeHtml(transaction.source || 'manual')}</span></td>
      <td><div class="row-actions"><button class="row-action" type="button" data-edit="${escapeHtml(transaction._id)}">Edit</button><button class="row-action delete-action" type="button" data-delete="${escapeHtml(transaction._id)}">Delete</button></div></td>
    </tr>`).join('')
    : '<tr><td class="empty-row" colspan="7">No transactions match these filters.</td></tr>';
}

function resetTransactionForm() {
  document.querySelector('#transactionForm').reset();
  document.querySelector('#transactionId').value = '';
  document.querySelector('#transactionFormTitle').textContent = 'Add transaction';
  document.querySelector('#transactionSubmit').textContent = 'Save transaction';
  document.querySelector('#transactionMessage').textContent = '';
  document.querySelector('#transactionMessage').className = 'form-message';
  const today = new Date();
  document.querySelector('#date').value = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function editTransaction(transactionId) {
  const transaction = visibleTransactions.find((item) => item._id === transactionId);
  if (!transaction) return;
  document.querySelector('#transactionId').value = transaction._id;
  document.querySelector('#type').value = transaction.type;
  document.querySelector('#amount').value = transaction.amount;
  document.querySelector('#category').value = transaction.category;
  document.querySelector('#date').value = transaction.date;
  document.querySelector('#description').value = transaction.description;
  document.querySelector('#transactionFormTitle').textContent = 'Edit transaction';
  document.querySelector('#transactionSubmit').textContent = 'Update transaction';
  document.querySelector('#transactionMessage').textContent = '';
  switchView('transactionForm');
}

async function submitTransaction(event) {
  event.preventDefault();
  const fields = {
    type: document.querySelector('#type').value,
    amount: Number(document.querySelector('#amount').value),
    category: document.querySelector('#category').value,
    date: document.querySelector('#date').value,
    description: document.querySelector('#description').value.trim()
  };
  const id = document.querySelector('#transactionId').value;
  const button = document.querySelector('#transactionSubmit');
  const message = document.querySelector('#transactionMessage');
  button.disabled = true;
  message.textContent = 'Saving transaction…';
  try {
    await requestJson(id ? `/api/transactions/${encodeURIComponent(id)}` : '/api/transactions', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(fields)
    });
    resetTransactionForm();
    await loadDashboard();
    await loadTransactions();
    switchView('transactions');
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message is-error';
  } finally {
    button.disabled = false;
  }
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function loadBudgets() {
  const month = document.querySelector('#budgetMonth').value || currentMonth();
  document.querySelector('#budgetMonthLabel').textContent = month;
  try {
    const result = await requestJson(`/api/budgets?month=${encodeURIComponent(month)}`);
    document.querySelector('#budgetSummary').innerHTML = `
      <div><span>Total budget</span><strong>${formatMoney(result.totalBudget)}</strong></div>
      <div><span>Total spending</span><strong>${formatMoney(result.totalSpending)}</strong></div>
      <div><span>Spending against budgets</span><strong>${formatMoney(result.budgetedSpending)}</strong></div>
      <div><span>Remaining budget</span><strong>${formatMoney(result.remaining)}</strong></div>
      <div><span>Utilisation</span><strong>${result.utilization}%</strong></div>`;
    document.querySelector('#budgetList').innerHTML = result.budgets.length
      ? result.budgets.map((budget) => `
        <article class="budget-row">
          <div class="budget-row-heading"><div><strong>${escapeHtml(budget.category)}</strong><span>${formatMoney(budget.spent)} spent of ${formatMoney(budget.amount)}</span></div><div class="row-actions"><strong class="status-${budget.alert}">${budget.utilization}%</strong><button class="row-action delete-action" type="button" data-budget-delete="${escapeHtml(budget._id)}">Delete</button></div></div>
          <div class="progress-track"><div class="progress-bar ${budget.alert}" style="width:${Math.min(100, budget.utilization)}%"></div></div>
          <p class="budget-alert">${budget.alert === 'exceeded' ? 'Budget exceeded.' : budget.alert === 'warning' ? 'Warning: at least 80% of this budget is used.' : `${formatMoney(budget.remaining)} remaining.`}</p>
        </article>`).join('')
      : '<p class="empty-row">No budget for this month. Add a total or category budget above.</p>';
  } catch (error) {
    setError(error.message);
  }
}

async function saveBudget(event) {
  event.preventDefault();
  const message = document.querySelector('#budgetMessage');
  const button = document.querySelector('#budgetSubmit');
  button.disabled = true;
  message.textContent = 'Saving budget…';
  try {
    await requestJson('/api/budgets', {
      method: 'POST',
      body: JSON.stringify({
        month: document.querySelector('#budgetMonth').value,
        category: document.querySelector('#budgetCategory').value,
        amount: Number(document.querySelector('#budgetAmount').value)
      })
    });
    document.querySelector('#budgetForm').reset();
    document.querySelector('#budgetMonth').value = currentMonth();
    message.textContent = 'Budget saved.';
    message.className = 'form-message is-success';
    await loadBudgets();
    await loadDashboard();
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message is-error';
  } finally {
    button.disabled = false;
  }
}

async function loadGoals() {
  try {
    const goals = await requestJson('/api/goals');
    document.querySelector('#goalList').innerHTML = goals.length
      ? goals.map((goal) => `
        <article class="content-panel goal-card">
          <div class="goal-card-heading"><div><p class="eyebrow">TARGET ${formatDate(goal.targetDate)}</p><h2>${escapeHtml(goal.name)}</h2></div><div class="row-actions"><button class="row-action" type="button" data-goal-edit="${escapeHtml(goal._id)}">Edit</button><button class="row-action delete-action" type="button" data-goal-delete="${escapeHtml(goal._id)}">Delete</button></div></div>
          <div class="goal-amounts"><strong>${formatMoney(goal.currentAmount)}</strong><span>of ${formatMoney(goal.targetAmount)}</span></div>
          <div class="progress-track"><div class="progress-bar" style="width:${goal.progress}%"></div></div>
          <div class="goal-foot"><span>${goal.progress}% complete</span><span>${formatMoney(goal.remaining)} remaining</span></div>
        </article>`).join('')
      : '<p class="empty-row content-panel">No savings goals yet. Create one to start tracking progress.</p>';
  } catch (error) {
    setError(error.message);
  }
}

function resetGoalForm() {
  document.querySelector('#goalForm').reset();
  document.querySelector('#goalId').value = '';
  document.querySelector('#goalCurrent').value = '0';
  document.querySelector('#goalSubmit').textContent = 'Create goal';
  document.querySelector('#goalCancel').hidden = true;
  document.querySelector('#goalMessage').textContent = '';
  document.querySelector('#goalMessage').className = 'form-message';
}

async function saveGoal(event) {
  event.preventDefault();
  const id = document.querySelector('#goalId').value;
  const message = document.querySelector('#goalMessage');
  const button = document.querySelector('#goalSubmit');
  const goal = {
    name: document.querySelector('#goalName').value.trim(),
    targetAmount: Number(document.querySelector('#goalTarget').value),
    currentAmount: Number(document.querySelector('#goalCurrent').value),
    targetDate: document.querySelector('#goalDate').value
  };
  button.disabled = true;
  message.textContent = 'Saving goal…';
  try {
    await requestJson(id ? `/api/goals/${encodeURIComponent(id)}` : '/api/goals', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(goal)
    });
    resetGoalForm();
    await loadGoals();
    await loadDashboard();
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message is-error';
  } finally {
    button.disabled = false;
  }
}

function renderAnalytics() {
  if (!analytics) return;
  const category = analytics.highestSpendingCategory;
  document.querySelector('#highestCategory').textContent = category
    ? `${category.category} · ${formatMoney(category.amount)}`
    : 'No expenses recorded';
  document.querySelector('#averageExpenses').textContent = formatMoney(analytics.averageMonthlyExpenses);
  document.querySelector('#budgetUtilization').textContent = analytics.budgetUtilization.amount
    ? `${analytics.budgetUtilization.percent}%`
    : 'No budget set';
  document.querySelector('#analyticsBudgetLabel').textContent = analytics.budgetUtilization.month;

  renderChart('monthlyChart', {
    type: 'bar',
    data: {
      labels: analytics.monthlyOverview.map((item) => new Date(`${item.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' })),
      datasets: [
        { label: 'Income', data: analytics.monthlyOverview.map((item) => item.income), backgroundColor: '#78978a' },
        { label: 'Expenses', data: analytics.monthlyOverview.map((item) => item.expenses), backgroundColor: '#a88160' },
        { label: 'Balance', data: analytics.monthlyOverview.map((item) => item.balance), type: 'line', borderColor: '#187866', backgroundColor: '#187866', tension: 0.2 }
      ]
    },
    options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
  });

  const utilization = analytics.budgetUtilization;
  document.querySelector('#budgetChartEmpty').hidden = Boolean(utilization.amount);
  document.querySelector('#budgetChart').parentElement.hidden = !utilization.amount;
  renderChart('budgetChart', {
    type: 'bar',
    data: {
      labels: ['Budget', 'Spending'],
      datasets: [{
        label: formatMoney(utilization.amount),
        data: [utilization.amount, utilization.spent],
        backgroundColor: ['#b4bcae', utilization.percent >= 100 ? '#a04438' : utilization.percent >= 80 ? '#a88160' : '#187866']
      }]
    },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } }
  });

  const prediction = analytics.prediction.nextMonth;
  const months = analytics.monthlyOverview;
  document.querySelector('#predictionSummary').textContent = prediction.available
    ? `Next-month estimate: ${formatMoney(prediction.predicted)}. The model uses ordinary least-squares linear regression on six monthly expense totals. This is an estimate, not a guarantee.`
    : prediction.reason;
  document.querySelector('#predictionEvaluation').textContent = prediction.available
    ? `Walk-forward evaluation on ${prediction.evaluation.testMonths} historical month(s): MAE ${formatMoney(prediction.evaluation.meanAbsoluteError)}${prediction.evaluation.meanAbsolutePercentageError === null ? '' : `; MAPE ${prediction.evaluation.meanAbsolutePercentageError}%`}.`
    : 'Accuracy evaluation will be available when there is enough monthly history.';
  renderChart('predictionChart', {
    type: 'line',
    data: {
      labels: [...months.map((item) => new Date(`${item.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' })), 'Next month'],
      datasets: [{
        label: 'Actual monthly expenses',
        data: [...months.map((item) => item.expenses), null],
        borderColor: '#187866',
        backgroundColor: '#187866',
        tension: 0.2
      }, {
        label: 'Estimated expenses',
        data: [...months.map(() => null), ...(prediction.available ? [prediction.predicted] : [null])],
        borderColor: '#a88160',
        backgroundColor: '#a88160',
        borderDash: [5, 4]
      }]
    },
    options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
  });
  document.querySelector('#categoryPredictionList').innerHTML = analytics.prediction.categoryPredictions.length
    ? analytics.prediction.categoryPredictions.map((item) => `<div class="compact-row"><span>${escapeHtml(item.category)}<small>Regression estimate</small></span><strong>${formatMoney(item.predicted)}</strong></div>`).join('')
    : '<p class="empty-row">Category estimates need at least three months with expenses in that category.</p>';
}

async function loadAnalytics() {
  try {
    analytics = await requestJson('/api/analytics');
    renderAnalytics();
  } catch (error) {
    setError(error.message);
  }
}

async function loadSetuStatus() {
  try {
    const [result, consents] = await Promise.all([
      requestJson('/api/integrations/setu/status'),
      requestJson('/api/integrations/setu/consents')
    ]);
    document.querySelector('#setuStatus').textContent = result.configured ? 'Sandbox configured' : 'Sandbox setup required';
    document.querySelector('#setuDescription').textContent = result.configured
      ? 'Sandbox credentials are present. Consent requests and data retrieval are sent through the configured Setu FIU product.'
      : `No external connection is active. Configure: ${result.missing.join(', ')}.`;
    document.querySelector('#setuSubmit').disabled = !result.configured;
    document.querySelector('#setuConsentList').innerHTML = consents.length
      ? consents.map((consent) => `
        <div class="compact-row">
          <span>Consent ${escapeHtml(consent.providerConsentId)}<small>${escapeHtml(consent.status)} · ${formatDate(consent.createdAt.slice(0, 10))}</small></span>
          <button class="row-action" type="button" data-import-consent="${escapeHtml(consent._id)}">Fetch consented transactions</button>
        </div>`).join('')
      : '<p class="empty-row">No consent requests have been created for this account.</p>';
  } catch (error) {
    setError(error.message);
  }
}

async function exportTransactions() {
  try {
    const query = buildFilterQuery();
    const response = await fetch(`/api/transactions/export.csv${query ? `?${query}` : ''}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (response.status === 401) {
      clearSession();
      throw new Error('Your session expired. Sign in again to continue.');
    }
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Could not export transactions.');
    }
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'transactions.csv';
    link.click();
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    setError(error.message);
  }
}

function setAuthMode(registering) {
  const form = document.querySelector('#authForm');
  form.dataset.mode = registering ? 'register' : 'login';
  document.querySelector('#nameField').hidden = !registering;
  document.querySelector('#authTitle').textContent = registering ? 'Create account' : 'Sign in';
  document.querySelector('#authPassword').autocomplete = registering ? 'new-password' : 'current-password';
  document.querySelector('#authSubmit').textContent = registering ? 'Create account' : 'Sign in';
  document.querySelector('#authModeToggle').textContent = registering ? 'Already have an account? Sign in' : 'Create an account';
  document.querySelector('#authMessage').textContent = '';
}

async function submitAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const registering = form.dataset.mode === 'register';
  const fields = {
    email: document.querySelector('#authEmail').value.trim(),
    password: document.querySelector('#authPassword').value
  };
  if (registering) fields.name = document.querySelector('#authName').value.trim();
  const button = document.querySelector('#authSubmit');
  button.disabled = true;
  setAuthMessage('Checking your account…', false);
  try {
    const result = await requestJson(`/api/auth/${registering ? 'register' : 'login'}`, {
      method: 'POST',
      body: JSON.stringify(fields)
    });
    setAuthenticated(result.user, result.token);
  } catch (error) {
    setAuthMessage(error.message);
  } finally {
    button.disabled = false;
  }
}

async function updateDatabaseStatus() {
  const statusElement = document.querySelector('#authServiceStatus');
  try {
    const response = await fetch('/api/health');
    const result = await response.json();
    const connected = result.database === 'connected';
    statusElement.textContent = connected
      ? 'Database connected. You can sign in or create an account.'
      : 'MongoDB is not running. Start MongoDB to sign in or create an account.';
    statusElement.classList.toggle('is-error', !connected);
  } catch {
    statusElement.textContent = 'Cannot reach the server. Check that the project is running.';
    statusElement.classList.add('is-error');
  }
}

async function signOut() {
  try {
    await requestJson('/api/auth/logout', { method: 'POST' });
  } catch (error) {
    if (accessToken) {
      setError(error.message);
      return;
    }
  }
  clearSession();
  setAuthMode(false);
}

async function restoreSession() {
  if (!accessToken) {
    document.querySelector('#authView').hidden = false;
    updateDatabaseStatus();
    return;
  }
  try {
    const result = await requestJson('/api/auth/me');
    currentUser = result.user;
    document.querySelector('#userName').textContent = currentUser.name;
    document.querySelector('#authView').hidden = true;
    document.querySelector('#appShell').hidden = false;
    populateCategoryOptions();
    await loadDashboard();
  } catch (error) {
    if (accessToken) {
      document.querySelector('#appShell').hidden = true;
      document.querySelector('#authView').hidden = false;
      setAuthMode(false);
      setAuthMessage(error.message || 'Could not verify the saved session. Check the server and try again.');
      return;
    }
    setAuthMode(false);
  }
}

document.querySelector('#authForm').addEventListener('submit', submitAuth);
document.querySelector('#authModeToggle').addEventListener('click', () => {
  setAuthMode(document.querySelector('#authForm').dataset.mode !== 'register');
});
document.querySelector('#logoutButton').addEventListener('click', signOut);
document.querySelector('#retryButton').addEventListener('click', loadDashboard);
document.querySelector('#transactionForm').addEventListener('submit', submitTransaction);
document.querySelector('#budgetForm').addEventListener('submit', saveBudget);
document.querySelector('#budgetMonth').addEventListener('change', loadBudgets);
document.querySelector('#goalForm').addEventListener('submit', saveGoal);
document.querySelector('#goalCancel').addEventListener('click', resetGoalForm);
document.querySelector('#exportButton').addEventListener('click', exportTransactions);
document.querySelector('#transactionFilters').addEventListener('submit', (event) => {
  event.preventDefault();
  currentFilters = {
    q: document.querySelector('#searchFilter').value.trim(),
    type: document.querySelector('#typeFilter').value,
    category: document.querySelector('#categoryFilter').value,
    from: document.querySelector('#fromFilter').value,
    to: document.querySelector('#toFilter').value
  };
  loadTransactions();
});
document.querySelector('#clearFilters').addEventListener('click', () => {
  document.querySelector('#transactionFilters').reset();
  currentFilters = {};
  loadTransactions();
});
document.querySelector('#setuConsentForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#setuMessage');
  const button = document.querySelector('#setuSubmit');
  button.disabled = true;
  try {
    const consentRequest = JSON.parse(document.querySelector('#consentRequest').value);
    const result = await requestJson('/api/integrations/setu/consents', {
      method: 'POST',
      body: JSON.stringify({ consentRequest })
    });
    message.textContent = `Consent request created with status "${result.status}". `;
    if (result.consentUrl) {
      const link = document.createElement('a');
      link.href = result.consentUrl;
      link.textContent = 'Open the Setu consent flow';
      link.target = '_blank';
      link.rel = 'noreferrer noopener';
      message.append(link);
    } else {
      message.append('Continue with the provider consent flow configured for your FIU product.');
    }
    message.className = 'form-message is-success';
    document.querySelector('#consentRequest').value = '';
    await loadSetuStatus();
  } catch (error) {
    message.textContent = error instanceof SyntaxError ? 'Enter valid JSON for the Setu consent request.' : error.message;
    message.className = 'form-message is-error';
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('click', async (event) => {
  const viewButton = event.target.closest('[data-view]');
  const goButton = event.target.closest('[data-go]');
  if (viewButton) switchView(viewButton.dataset.view);
  if (goButton) {
    resetTransactionForm();
    switchView(goButton.dataset.go);
  }

  const editButton = event.target.closest('[data-edit]');
  if (editButton) editTransaction(editButton.dataset.edit);

  const deleteButton = event.target.closest('[data-delete]');
  if (deleteButton) {
    deleteButton.disabled = true;
    try {
      await requestJson(`/api/transactions/${encodeURIComponent(deleteButton.dataset.delete)}`, { method: 'DELETE' });
      await loadDashboard();
      await loadTransactions();
    } catch (error) {
      setError(error.message);
      deleteButton.disabled = false;
    }
  }

  const budgetDeleteButton = event.target.closest('[data-budget-delete]');
  if (budgetDeleteButton) {
    try {
      await requestJson(`/api/budgets/${encodeURIComponent(budgetDeleteButton.dataset.budgetDelete)}`, { method: 'DELETE' });
      await loadBudgets();
      await loadDashboard();
    } catch (error) {
      setError(error.message);
    }
  }

  const goalEditButton = event.target.closest('[data-goal-edit]');
  if (goalEditButton) {
    try {
      const goals = await requestJson('/api/goals');
      const goal = goals.find((item) => item._id === goalEditButton.dataset.goalEdit);
      if (goal) {
        document.querySelector('#goalId').value = goal._id;
        document.querySelector('#goalName').value = goal.name;
        document.querySelector('#goalTarget').value = goal.targetAmount;
        document.querySelector('#goalCurrent').value = goal.currentAmount;
        document.querySelector('#goalDate').value = goal.targetDate;
        document.querySelector('#goalSubmit').textContent = 'Update goal';
        document.querySelector('#goalCancel').hidden = false;
        document.querySelector('#goalName').focus();
      }
    } catch (error) {
      setError(error.message);
    }
  }

  const importButton = event.target.closest('[data-import-consent]');
  if (importButton) {
    importButton.disabled = true;
    try {
      const result = await requestJson(`/api/integrations/setu/consents/${encodeURIComponent(importButton.dataset.importConsent)}/import`, { method: 'POST' });
      const message = document.querySelector('#setuMessage');
      message.textContent = `Imported ${result.imported}; duplicates skipped ${result.duplicates}; rejected ${result.rejected}.`;
      message.className = 'form-message is-success';
      await loadDashboard();
      await loadTransactions();
    } catch (error) {
      setError(error.message);
    } finally {
      importButton.disabled = false;
    }
  }

  const goalDeleteButton = event.target.closest('[data-goal-delete]');
  if (goalDeleteButton) {
    try {
      await requestJson(`/api/goals/${encodeURIComponent(goalDeleteButton.dataset.goalDelete)}`, { method: 'DELETE' });
      await loadGoals();
      await loadDashboard();
    } catch (error) {
      setError(error.message);
    }
  }
});

document.querySelector('#budgetMonth').value = currentMonth();
setAuthMode(false);
restoreSession();
window.setInterval(() => {
  if (!accessToken) updateDatabaseStatus();
}, 15000);
