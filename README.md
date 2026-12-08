# Personal Finance Dashboard

A full-stack finance tracker built with HTML, CSS, vanilla JavaScript, Express, MongoDB, and Mongoose. Each account owns its transactions, monthly budgets, savings goals, and analytics. Forecasts are calculated from that account's actual expense history.

## Problem statement

Students often record money in different places and cannot easily see spending patterns or progress toward savings goals. This application keeps those records in one private dashboard and calculates summaries from saved records rather than hardcoded totals.

## Objectives

- Record and manage income and expenses.
- Keep each user's records private behind password-based authentication and JWT authorization.
- Track monthly and category budgets and savings goals.
- Show transaction analytics and an explainable expense estimate.
- Provide CSV exports and prepare a consent-based financial-data integration for India.

## Features

- Registration, login, rate-limited sign-in attempts, and server-invalidated logout tokens.
- Transaction create, list, edit, delete, text search, and category/type/date filters.
- CSV download of all or currently filtered transactions.
- Overall and category budgets with spending, remaining amount, utilisation, 80% warning, and exceeded state.
- Savings goal create, edit, delete, progress, and remaining target calculations.
- All-time totals, category analysis, six-month income/expense/balance summaries, highest spending category, and average monthly expenses.
- Six-month linear-regression expense estimates, category forecasts when enough history exists, and walk-forward error measurements.
- Per-account source labels (`manual`, `sample`, or `imported`) and duplicate prevention for imported record IDs.
- Setu Account Aggregator adapter endpoints, gated on sandbox configuration and customer consent.

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Charts | Chart.js |
| Backend | Node.js 18+, Express 5 REST API |
| Database | MongoDB with Mongoose |
| Authentication | bcryptjs password hashes and JWT |

No React, Angular, or TypeScript is used.

## Architecture and data flow

```text
Browser (frontend/)
  ├─ HTML/CSS and vanilla JavaScript
  ├─ Chart.js, loaded from the local npm package
  └─ Bearer JWT in sessionStorage
         │ same-origin JSON/CSV HTTP requests
         ▼
Express app (server.js)
  ├─ route modules → controllers → Mongoose models
  ├─ JWT authentication and request validation
  ├─ Setu Account Aggregator adapter (provider service)
  └─ centralized HTTP error handling
         │
         ▼
MongoDB: users, transactions, budgets, goals, consent references
```

The browser sends JSON to Express. Protected routes verify the token and attach its user ID. Controllers include that ID in every user-owned database query. Mongoose validates and stores records in MongoDB. Analytics are derived from the signed-in user's transactions; no dashboard totals or forecast values are seeded or randomly generated.

### Backend layout

```text
src/
├── config/       # Transaction categories
├── controllers/  # Request validation, database operations, responses
├── middleware/   # Authentication and error responses
├── models/       # Mongoose schemas and indexes
├── routes/       # REST endpoint definitions
├── services/     # Regression forecast and Setu API client
└── utils/        # Shared input validation
scripts/          # One-time legacy JSON migration
test/             # Node.js built-in unit tests
frontend/         # Single-page HTML/CSS/JavaScript client
```

## Database schema

| Model | Important fields | Ownership / constraints |
| --- | --- | --- |
| `User` | name, unique normalized email, passwordHash, tokenVersion | Password hash excluded from ordinary queries; token version invalidates all prior JWTs at logout |
| `Transaction` | userId, type, amount, category, date, description, source, externalId | `userId` required; imported IDs unique per user; source distinguishes manual, sample, and imported data |
| `Budget` | userId, month, category, amount | Unique per user/month/category; `All categories` represents a monthly total budget |
| `Goal` | userId, name, targetAmount, currentAmount, targetDate | User-specific progress derived from target/current amounts |
| `AccountAggregatorConsent` | userId, providerConsentId, status | Stores only the signed-in user's provider consent reference and status |

Amounts are represented as positive INR values. Transaction dates and budget months use `YYYY-MM-DD` and `YYYY-MM` strings so monthly grouping is not affected by timezone conversion.

## Install and run

Prerequisites: Node.js 18.18 or newer, npm, and MongoDB Community Server or a MongoDB Atlas database.

1. Install packages:

   ```powershell
   npm install
   ```

2. Create the local environment file and set a random JWT secret of at least 32 characters:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and set `MONGODB_URI` to your running local MongoDB or Atlas connection string. Never commit `.env`.

3. Start the server:

   ```powershell
   npm start
   ```

   For automatic restart during development:

   ```powershell
   npm run dev
   ```

4. Open `http://localhost:3000`, create an account, and use the dashboard. The server and frontend share one origin.

The web page can still open when MongoDB is stopped; the sign-in screen reports database availability, and database-backed APIs return HTTP `503` until MongoDB connects. The server retries the configured MongoDB connection periodically. Account creation, login, and finance features require MongoDB to be running.

To use local MongoDB, start the MongoDB service installed on your machine, then the example URI is `mongodb://127.0.0.1:27017/personal-finance-dashboard`. For Atlas, create a database user, allow only the required network access, and use the connection string supplied by Atlas.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP port; defaults to `3000` |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Random signing key (minimum 32 characters) |
| `SETU_API_BASE_URL` | Only for Setu sandbox | FIU base URL supplied for your Setu product |
| `SETU_CLIENT_ID` | Only for Setu sandbox | Setu sandbox client ID |
| `SETU_CLIENT_SECRET` | Only for Setu sandbox | Setu sandbox secret; never expose to frontend |
| `SETU_PRODUCT_INSTANCE_ID` | Only for Setu sandbox | Setu product instance ID |
| `SETU_CONSENT_PATH` | Only for Setu sandbox | Consent API path from your current Setu API documentation |
| `SETU_DATA_PATH` | Only for Setu sandbox | Data-fetch API path; use `:consentId` where the provider path requires it |

`.env.example` contains placeholders. Setu paths and request data must match the sandbox configuration assigned to your FIU product; this project intentionally does not invent provider endpoints or consent data.

## API documentation

All routes below except `GET /api/health`, registration, and login require `Authorization: Bearer <JWT>`. User-owned resources are always scoped by the authenticated account.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server and MongoDB connection status |
| `POST` | `/api/auth/register` | Register `{ "name", "email", "password" }`; returns token and public user |
| `POST` | `/api/auth/login` | Sign in; invalid credentials receive a generic 401 |
| `GET` | `/api/auth/me` | Validate token and return current public user |
| `POST` | `/api/auth/logout` | Increment token version and invalidate that account's existing tokens |
| `GET` | `/api/transactions` | List; optional `q`, `type`, `category`, `from`, and `to` filters |
| `POST` | `/api/transactions` | Add a validated manual transaction |
| `PUT` | `/api/transactions/:id` | Edit a transaction belonging to the current user |
| `DELETE` | `/api/transactions/:id` | Delete a transaction belonging to the current user |
| `GET` | `/api/transactions/export.csv` | Export all transactions or the same query-filtered results |
| `GET` | `/api/analytics` | User-specific totals, categories, monthly series, budgets, goals, and forecasts |
| `GET` | `/api/budgets?month=YYYY-MM` | Budget limits and current spending / utilisation for the month |
| `POST` | `/api/budgets` | Create or update `{ "month", "category", "amount" }` |
| `DELETE` | `/api/budgets/:id` | Delete an owned budget |
| `GET` | `/api/goals` | List owned savings goals with derived progress |
| `POST` | `/api/goals` | Create `{ "name", "targetAmount", "currentAmount", "targetDate" }` |
| `PUT` | `/api/goals/:id` | Edit an owned savings goal |
| `DELETE` | `/api/goals/:id` | Delete an owned savings goal |
| `GET` | `/api/integrations/setu/status` | Report whether required Setu sandbox configuration is present |
| `GET` | `/api/integrations/setu/consents` | List consent references belonging to the current user |
| `POST` | `/api/integrations/setu/consents` | Send `{ "consentRequest": { ... } }` to the configured Setu consent path |
| `POST` | `/api/integrations/setu/consents/:consentId/import` | Fetch consented data and import normalized transactions |

Transaction type is `income` or `expense`; supported categories are Food, Travel, Education, Shopping, Bills, Entertainment, Health, and Other. Amount must be positive, description is limited to 120 characters, and dates must be valid calendar dates.

## Financial API integration: India

The selected provider is **Setu Account Aggregator**. Setu's official [Account Aggregator overview](https://docs.setu.co/data/account-aggregator/overview) describes its AA gateway in partnership with licensed Account Aggregators, consented financial-information sharing, and a mock FIP for sandbox testing. Its [official quickstart](https://docs.setu.co/data/account-aggregator/quickstart) describes creating an FIU and sandbox data product in Setu Bridge, obtaining `x-client_id`, `x-client-secret`, and `x-product-instance-id`, and testing FIU APIs. The developer's FIU/product registration, credentials, provider-supplied API paths, and customer approval remain external prerequisites.

The server-side Setu service sends the documented credential headers and never asks for bank passwords, UPI PINs, OTPs, or card security codes. Imported entries are tagged `imported`, scoped to the current user, validated, and deduplicated by provider transaction ID. The importer currently expects the configured data endpoint to return a normalized `transactions` array (`transactionId`, `date`, `amount`, `type`, `category`, `description`). Setu product responses and encrypted financial-information formats can vary; the response adapter must be matched to the actual approved FIU sandbox product before claiming a live/sandbox import demonstration. No bank connection is active without credentials and consent.

## Expense prediction

`src/services/expensePrediction.js` applies ordinary least-squares linear regression to the last six monthly expense totals and extrapolates one month. It reports no prediction until at least three different months contain expenses. Category forecasts have the same minimum-data rule per category. A walk-forward test predicts each available historical month using only preceding months and reports mean absolute error (MAE) and mean absolute percentage error (MAPE) where actual values are nonzero. The UI labels values as estimates; this is a simple educational baseline, not investment or financial advice.

## Legacy JSON migration

The old `data/transactions.json` is no longer read by the running application. To copy its existing records into one account's MongoDB, first register that account and then run:

```powershell
npm run migrate:legacy -- student@example.com
```

This one-time script labels migrated rows `sample`, uses a per-account legacy ID to avoid duplicate imports, skips invalid/already-migrated rows, and leaves the JSON file unchanged. Do not assign records to an account unless the owner is correct.

## Testing

Run the automated unit tests:

```powershell
npm test
```

The tests cover transaction/date and filter validation, CSV escaping/formula safety, budget thresholds, goal progress, prediction estimates/insufficient history/walk-forward evaluation, static frontend and Chart.js serving, and unauthenticated API rejection. The application also requires a configured reachable MongoDB instance for full data-backed HTTP checks. Verify database-backed features using two separate accounts to confirm data isolation. `/api/health` reports database connectivity. MongoDB persistence and live Setu sandbox calls cannot be confirmed until the required local services, FIU approval, and credentials are configured.

Manual acceptance checklist:

- Register, sign in with valid/invalid credentials, and sign out; confirm the previous token is rejected.
- Use two accounts and check each one's transactions, budgets, goals, exports, analytics, and integration consents.
- Add/edit/delete transactions; search and apply each filter; export filtered CSV.
- Create overall/category budgets and verify under-80%, 80%+, and exceeded states from actual expenses.
- Create/edit/delete savings goals and verify remaining amount/progress.
- Compare analytics with saved transactions; test forecast availability, estimates, and evaluation fields.
- With Setu sandbox approved, complete an explicitly consented test flow and verify import/deduplication against the FIU product's actual data response.

## Screenshots

Capture screenshots from the running, configured application for sign-in, dashboard, filtered/exportable transactions, budgets, savings goals, analytics/estimate, and the Setu configuration status. Do not use fabricated account data in submission screenshots. Add approved screenshots here before final submission.

## Limitations and final-submission checklist

- MongoDB must be running and configured before the app can start.
- Setu Account Aggregator FIU onboarding, sandbox product credentials, consent approval, provider paths, and response-format adaptation are external prerequisites. No live bank access is claimed.
- Forecasting is an explainable linear baseline. Sparse/seasonal/irregular spending can reduce its usefulness.
- Access tokens are held in browser `sessionStorage` and expire after seven days; HTTPS is required for a deployed environment.

Track all six mandatory final requirements in [FINAL_SUBMISSION_CHECKLIST.md](./FINAL_SUBMISSION_CHECKLIST.md). Viva notes are in [SECOND_REVIEW_VIVA.md](./SECOND_REVIEW_VIVA.md) and [FINAL_SUBMISSION_VIVA.md](./FINAL_SUBMISSION_VIVA.md).
