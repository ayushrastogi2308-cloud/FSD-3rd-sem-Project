# Second Review Viva Notes

## Project summary

Personal Finance Dashboard is a full-stack application that lets a user register, record income and expenses, set monthly budgets, track savings goals, and review analytics. The browser uses HTML, CSS, vanilla JavaScript, and Chart.js. Express provides REST endpoints, MongoDB persists records through Mongoose, and JWT protects account-specific routes.

## Architecture and data flow

1. The user signs in through `frontend/index.html`; `frontend/script.js` sends the form to `POST /api/auth/login`.
2. The backend checks the bcryptjs password hash and returns a short-lived JWT and public user profile.
3. The frontend keeps the JWT in `sessionStorage` and sends it as a Bearer token for protected calls.
4. `src/middleware/authenticate.js` verifies the token and checks its token version against MongoDB.
5. Express routes call controllers, which validate inputs and query Mongoose models using the authenticated user ID.
6. JSON responses update the dashboard and Chart.js visualizations. MongoDB is the persistent database; the JSON file is only a one-time migration source.

## Main frontend and backend files

- `frontend/index.html`: authentication screen and dashboard, transactions, budget, goal, analytics, and financial integration views.
- `frontend/style.css`: restrained, responsive dashboard styling.
- `frontend/script.js`: API requests, form handling, filtering, CSV downloads, rendering, and charts.
- `server.js`: Express setup, static files, API mounting, security headers, MongoDB connection, and HTTP error middleware.
- `src/routes/`: URL and HTTP-method mapping.
- `src/controllers/`: endpoint validation and data operations.
- `src/models/`: MongoDB document structures and indexes.
- `src/middleware/authenticate.js`: protected-route authentication.

## Important concepts

### What is Express.js?

Express is a Node.js web framework. It provides readable middleware and route handling, so endpoints such as `GET /api/transactions` and `POST /api/goals` do not need a hand-written HTTP router.

### What do MongoDB and Mongoose do?

MongoDB stores application documents persistently. Mongoose defines schemas, field constraints, indexes, and model operations. For example, each transaction has a required `userId`, and a compound index prevents the same external imported transaction ID being stored twice for one user.

### How does authentication work?

Registration validates name/email/password, hashes the password with bcryptjs, and stores the hash instead of plaintext. Login compares the entered password with the hash and signs a JWT. Protected routes validate the JWT and retrieve its user ID. Logout increments the user's token version, which invalidates previously issued tokens.

### How is a transaction saved?

The browser submits a transaction form to `POST /api/transactions`. The protected route identifies the user, the controller validates type/amount/category/date/description, and the Mongoose model stores a document with that `userId`. Updates/deletes match both transaction ID and user ID.

### How do budgets and alerts work?

A budget is unique per user, month, and category. The budget API sums current expense documents for the selected month, calculates remaining amount and utilisation, and marks 80% use as a warning or 100% as exceeded. Editing/deleting a transaction automatically changes the next calculation because spending is derived from transaction records.

### How do savings goals work?

A goal stores its name, target amount, current saved amount, and target date. The API derives remaining amount as `max(0, target - current)` and progress as a percentage capped at 100.

## Sample viva questions and answers

**Q: Why use a database instead of a JSON file?**  
A: MongoDB supports persistent multi-user records and indexed queries. JSON-file writes are not suitable for concurrent users, ownership isolation, or reliable record updates.

**Q: How do you keep one user's data from appearing to another?**  
A: The authentication middleware obtains the user ID from a verified token. Controllers include this ID in every user-owned query, including transactions, budgets, goals, exports, and consent references.

**Q: Why hash passwords?**  
A: A hash makes stored credentials unusable as plaintext if the database is exposed. bcryptjs uses a work factor to make password guessing more expensive.

**Q: Is the JWT the user's password?**  
A: No. It is a signed, expiring credential sent with API requests. The server verifies its signature and expiry; it does not contain the password.

**Q: What happens when a user deletes a transaction?**  
A: The delete query checks both the document ID and the logged-in user ID. MongoDB removes only the owned record; summaries and budget spending recalculate from the remaining records.

**Q: What happens when there is too little expense history?**  
A: The prediction service reports that there is insufficient history instead of displaying a random or hardcoded estimate.

## Current demonstration caveat

MongoDB must be running and configured for data-backed demonstration. Setu Account Aggregator requires FIU/product onboarding and credentials from Setu. Its integration status is shown honestly; do not describe a sandbox or live bank connection as active until a consented provider test has succeeded.
