# Final Submission Viva Notes

## Project architecture

The project is a same-origin application. The browser loads the vanilla JavaScript client, which calls REST APIs on Express and renders responses. Express routes delegate to controllers, the authentication middleware verifies JWTs, and Mongoose persists user-owned documents in MongoDB. Separate services contain the expense forecasting method and Setu Account Aggregator HTTP adapter.

## Feature explanations and data flow

### Express.js migration

`server.js` configures Express security headers, JSON parsing, static frontend files, API routers, and the centralized 404/error middleware. Each REST resource has a route module, so HTTP paths are separate from data-processing logic. The migration preserves the original dashboard views and transaction workflows while replacing the Core Node.js handler.

### MongoDB and Mongoose

Mongoose models define `User`, `Transaction`, `Budget`, `Goal`, and `AccountAggregatorConsent`. Schemas validate types and limits; indexes enforce unique email, unique monthly budgets, and unique per-user imported transaction IDs. MongoDB provides persistence across restarts. The migration script copies legacy JSON records into an explicitly chosen account and labels them as sample records; the running application does not use JSON as its database.

### Authentication, JWT, and password hashing

Registration checks the input, lowercases the email, hashes the password with bcryptjs, and saves the hash. Login compares the submitted password using bcrypt. A signed JWT expires after seven days. The browser stores it in session storage and attaches it to API requests. Middleware verifies signature/expiry and checks a per-user token version. Logout increments that version, invalidating already issued tokens. Sensitive signing and database values live in `.env`, not browser JavaScript.

### Transaction management

Transactions contain an owner, type, amount, category, calendar date, description, source, and optional external ID. Controllers validate new/edited input. Listing supports text, category, type, and inclusive date filters. Mutations always query by both transaction ID and owner ID. CSV export reuses the filter logic and is protected by the same JWT middleware.

### Budgets

Each budget is defined by a user, `YYYY-MM` month, and category (including `All categories`). When the budget endpoint is called, expense records for that user and month are grouped and summed. It derives remaining budget and percentage used. At 80% the status becomes warning; at 100% it becomes exceeded. Because the totals are recomputed from transactions, transaction changes are reflected without maintaining a stale total.

### Savings goal tracking

Each goal stores its user, name, target amount, current savings, and target date. Progress and remaining amount are derived for display. Create, edit, and delete operations are protected and scoped to the current account.

### Analytics

Analytics controllers load only the authenticated user's transactions. They calculate all-time totals, category spending/highest category, and six calendar months of income, expenses, and monthly balances. Average expense is the mean across the six displayed months, including zero-spend months. Budget utilisation and goal progress use each account's saved records.

### Financial API integration

The provider selected for India is Setu Account Aggregator. Account Aggregator sharing is based on explicit customer consent, and Setu's official developer quickstart describes FIU sandbox/product setup and credentials. The backend keeps credentials server-side, initiates consent through configured provider paths, stores a user-owned consent reference, and fetches data only for that user's consent. The importer validates a normalized transaction result and uses a unique per-user external ID for duplicate prevention. It never asks for bank passwords, UPI PINs, OTPs, or card security codes.

The sandbox requires Setu FIU/product onboarding, assigned paths/credentials, consent approval, and potentially adaptation to the actual product's financial-information response format. These steps cannot be truthfully reported as complete without provider access and a successful sandbox test. The status UI and README identify that limitation.

### ML-based expense prediction

This educational forecasting feature uses ordinary least-squares linear regression on six monthly expense totals. If fewer than three months have nonzero expenses, the API returns an insufficient-history message. It extrapolates one next-month estimate, clamps negative estimates to zero, and provides category forecasts only where the category has enough monthly observations. The model uses a walk-forward backtest: for each test month, it fits on preceding months only, then calculates MAE and MAPE. MAPE excludes zero-actual months because division by zero is undefined. Predictions are estimates, not guaranteed outcomes.

## Important viva questions and answers

**Q: Why choose Express instead of writing a Node HTTP router?**  
A: Express provides standard routing, middleware composition, request parsing, and error handling. It makes the API easier to extend and keeps route definitions readable.

**Q: Why use Mongoose?**  
A: Mongoose maps JavaScript models to MongoDB documents and adds schema validation, indexes, and a consistent query API.

**Q: How do you prevent horizontal access to another user's transaction?**  
A: A valid JWT sets `request.userId`. Every transaction lookup/update/delete/export includes that owner ID in its MongoDB filter, so knowing another record's ID is insufficient.

**Q: How does logout revoke a stateless JWT?**  
A: The JWT includes the account's token version. Logout increments the version stored on the user. Authentication checks that value; old tokens no longer match.

**Q: What makes the transaction CSV safe to export?**  
A: The endpoint requires authentication, uses the current user's filters, limits the result set, quotes/escapes CSV fields, and prefixes spreadsheet-formula-leading text values.

**Q: How are budget warnings updated after a transaction edit?**  
A: Budget use is calculated from current expense documents each time the budget endpoint is requested. There is no separate cached spending total to become stale.

**Q: Is the forecast a neural network or guaranteed AI?**  
A: No. It is a deterministic, explainable linear-regression baseline. The UI states its assumptions, data sufficiency threshold, and historical error metrics.

**Q: How can forecast accuracy be measured without data leakage?**  
A: The backtest predicts each test month using only months before it. MAE measures the average rupee error; MAPE reports average percentage error only for nonzero actuals.

**Q: Does the project have a live bank connection?**  
A: Not unless a Setu FIU sandbox/product is configured, the customer consents, and the provider data response is successfully mapped/imported. The UI explicitly reports missing setup and does not invent financial records.

**Q: Which validation is performed on the server?**  
A: The server checks object shape, transaction type/category, positive bounded amounts, actual calendar dates, text length, valid budget months, goal values, authentication, and ownership before writing or returning records.

## Final demonstration order

1. Show registration/login and explain the protected API.
2. Add, edit, filter, and export a transaction.
3. Set a monthly/category budget and show warning/exceeded calculations from recorded expenses.
4. Create and update a savings goal.
5. Compare dashboard analytics to actual records.
6. Show a prediction with its historical evaluation, or the insufficient-history message.
7. Show MongoDB persistence and `/api/health`.
8. Show Setu integration status and, only if provider prerequisites are complete, a consented sandbox request/import. Clearly distinguish this from a live bank connection.
