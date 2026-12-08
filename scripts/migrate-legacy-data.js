require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const { validateTransaction } = require('../src/utils/validation');

async function migrateLegacyData() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error('Provide the registered account email: npm run migrate:legacy -- user@example.com');
  }
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in .env.');

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const user = await User.findOne({ email });
    if (!user) throw new Error(`No registered account was found for ${email}. Create an account first.`);

    const legacyPath = path.join(__dirname, '..', 'data', 'transactions.json');
    const legacyTransactions = JSON.parse(await fs.readFile(legacyPath, 'utf8'));
    if (!Array.isArray(legacyTransactions)) throw new Error('Legacy transaction file must contain a JSON array.');

    let imported = 0;
    let skipped = 0;
    for (const record of legacyTransactions) {
      if (validateTransaction(record)) {
        skipped += 1;
        continue;
      }

      const externalId = `legacy-${String(record.id)}`;
      const result = await Transaction.updateOne(
        { userId: user._id, externalId },
        {
          $setOnInsert: {
            userId: user._id,
            externalId,
            type: record.type,
            amount: record.amount,
            category: record.category,
            date: record.date,
            description: record.description.trim(),
            source: 'sample'
          }
        },
        { upsert: true }
      );
      if (result.upsertedCount) imported += 1;
      else skipped += 1;
    }

    console.log(`Legacy migration complete. Imported: ${imported}; skipped invalid/already-migrated records: ${skipped}.`);
    console.log('The original JSON file was left unchanged as a backup.');
  } finally {
    await mongoose.disconnect();
  }
}

migrateLegacyData().catch(async (error) => {
  console.error(`Legacy migration failed: ${error.message}`);
  await mongoose.disconnect();
  process.exitCode = 1;
});
