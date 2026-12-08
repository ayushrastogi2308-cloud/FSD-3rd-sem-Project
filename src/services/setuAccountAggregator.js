function getSetuConfiguration() {
  const required = [
    'SETU_API_BASE_URL',
    'SETU_CLIENT_ID',
    'SETU_CLIENT_SECRET',
    'SETU_PRODUCT_INSTANCE_ID',
    'SETU_CONSENT_PATH',
    'SETU_DATA_PATH'
  ];
  const missing = required.filter((name) => !process.env[name]);
  return { configured: missing.length === 0, missing };
}

function providerUrl(pathValue) {
  const base = new URL(process.env.SETU_API_BASE_URL);
  if (base.protocol !== 'https:' && base.hostname !== 'localhost' && base.hostname !== '127.0.0.1') {
    throw new Error('Setu API base URL must use HTTPS.');
  }
  const normalizedPath = pathValue.replace(/^\/+/, '');
  return new URL(normalizedPath, base.toString().endsWith('/') ? base : `${base}/`);
}

async function setuRequest(pathValue, options = {}) {
  const { configured, missing } = getSetuConfiguration();
  if (!configured) {
    const error = new Error(`Setu Account Aggregator is not configured. Missing: ${missing.join(', ')}.`);
    error.status = 503;
    throw error;
  }

  let url;
  try {
    url = providerUrl(pathValue);
  } catch {
    const error = new Error('Setu API configuration is invalid.');
    error.status = 503;
    throw error;
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-client_id': process.env.SETU_CLIENT_ID,
        'x-client-secret': process.env.SETU_CLIENT_SECRET,
        'x-product-instance-id': process.env.SETU_PRODUCT_INSTANCE_ID,
        ...options.headers
      },
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    const providerError = new Error('Setu Account Aggregator could not be reached. Check the sandbox service and network.');
    providerError.status = 502;
    providerError.cause = error;
    throw providerError;
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const providerError = new Error(
      response.status === 401 || response.status === 403
        ? 'Setu rejected the configured credentials or product. Check the sandbox configuration.'
        : 'Setu could not complete the financial data request.'
    );
    providerError.status = 502;
    throw providerError;
  }
  if (!body) {
    const providerError = new Error('Setu returned an unreadable response.');
    providerError.status = 502;
    throw providerError;
  }
  return body;
}

async function createConsent(consentRequest) {
  return setuRequest(process.env.SETU_CONSENT_PATH, {
    method: 'POST',
    body: JSON.stringify(consentRequest)
  });
}

async function fetchConsentData(consentId) {
  const dataPath = process.env.SETU_DATA_PATH.replace(':consentId', encodeURIComponent(consentId));
  return setuRequest(dataPath, { method: 'GET' });
}

module.exports = { createConsent, fetchConsentData, getSetuConfiguration };
