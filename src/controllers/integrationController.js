const Transaction = require('../models/Transaction');
const AccountAggregatorConsent = require('../models/AccountAggregatorConsent');
const setuService = require('../services/setuAccountAggregator');
const { validateTransaction } = require('../utils/validation');

function getStatus(request, response) {
  const { configured, missing } = setuService.getSetuConfiguration();
  return response.json({
    provider: 'Setu Account Aggregator',
    region: 'India',
    configured,
    status: configured ? 'sandbox_credentials_configured' : 'awaiting_sandbox_setup',
    missing,
    note: 'Setu sandbox access requires FIU/product setup and credentials. Imported records require explicit user consent.'
  });
}

async function listSetuConsents(request, response) {
  const consents = await AccountAggregatorConsent.find({ userId: request.userId })
    .sort({ createdAt: -1 })
    .select('providerConsentId status createdAt')
    .lean();
  return response.json(consents);
}

async function createSetuConsent(request, response, next) {
  const consentRequest = request.body?.consentRequest;
  if (!consentRequest || typeof consentRequest !== 'object' || Array.isArray(consentRequest)) {
    return response.status(400).json({ message: 'Provide the provider consent request object as consentRequest.' });
  }

  try {
    const providerResponse = await setuService.createConsent(consentRequest);
    const providerConsentId = providerResponse.id || providerResponse.consentId;
    if (typeof providerConsentId !== 'string' || !providerConsentId) {
      return response.status(502).json({ message: 'Setu did not return a consent identifier. No consent was saved.' });
    }
    const consent = await AccountAggregatorConsent.create({
      userId: request.userId,
      providerConsentId,
      status: providerResponse.status || 'created'
    });
    const candidateUrl = providerResponse.redirectUrl || providerResponse.url;
    let consentUrl = null;
    if (typeof candidateUrl === 'string') {
      try {
        const parsedUrl = new URL(candidateUrl);
        if (parsedUrl.protocol === 'https:') consentUrl = parsedUrl.toString();
      } catch {
        consentUrl = null;
      }
    }
    return response.status(201).json({
      id: consent.id,
      status: consent.status,
      providerConsentId: consent.providerConsentId,
      consentUrl
    });
  } catch (error) {
    return next(error);
  }
}

function normalizeImportedTransaction(item) {
  if (!item || typeof item !== 'object') return null;
  const transaction = {
    type: item.type,
    amount: Number(item.amount),
    category: item.category,
    date: item.date,
    description: item.description,
    externalId: String(item.transactionId || item.externalId || '')
  };
  if (!transaction.externalId || validateTransaction(transaction)) return null;
  return transaction;
}

async function importSetuTransactions(request, response, next) {
  const consent = await AccountAggregatorConsent.findOne({
    _id: request.params.consentId,
    userId: request.userId
  });
  if (!consent) return response.status(404).json({ message: 'Account Aggregator consent not found.' });

  try {
    const providerResponse = await setuService.fetchConsentData(consent.providerConsentId);
    const records = Array.isArray(providerResponse.transactions) ? providerResponse.transactions : [];
    if (!records.length) {
      return response.status(422).json({
        message: 'The provider response contains no normalized transactions. Configure the Setu response adapter for your FIU product before importing.'
      });
    }

    let imported = 0;
    let duplicates = 0;
    let rejected = 0;
    for (const item of records) {
      const transaction = normalizeImportedTransaction(item);
      if (!transaction) {
        rejected += 1;
        continue;
      }
      try {
        await Transaction.create({
          ...transaction,
          source: 'imported',
          userId: request.userId
        });
        imported += 1;
      } catch (error) {
        if (error.code === 11000) duplicates += 1;
        else throw error;
      }
    }
    return response.json({ imported, duplicates, rejected });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createSetuConsent, getStatus, importSetuTransactions, listSetuConsents };
