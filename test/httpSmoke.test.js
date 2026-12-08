const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { app } = require('../server');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('serves the dashboard and local Chart.js asset', async () => {
  const page = await fetch(baseUrl);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Personal Finance Dashboard/);

  const chart = await fetch(`${baseUrl}/vendor/chart.umd.js`);
  assert.equal(chart.status, 200);
  assert.match(chart.headers.get('content-type'), /javascript/);
  await chart.body.cancel();
});

test('health endpoint reports server status and financial routes require authentication', async () => {
  const healthResponse = await fetch(`${baseUrl}/api/health`);
  const health = await healthResponse.json();
  assert.equal(health.status, 'ok');
  assert.ok(['connected', 'disconnected'].includes(health.database));

  if (health.database === 'connected') {
    assert.equal(healthResponse.status, 200);
    const privateResponse = await fetch(`${baseUrl}/api/transactions`);
    assert.equal(privateResponse.status, 401);
    assert.match((await privateResponse.json()).message, /sign in/);
  } else {
    assert.equal(healthResponse.status, 503);
    const privateResponse = await fetch(`${baseUrl}/api/transactions`);
    assert.equal(privateResponse.status, 503);
    assert.match((await privateResponse.json()).message, /Database is unavailable/);
  }
});
