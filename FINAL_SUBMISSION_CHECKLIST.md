# Final Submission Checklist

Keep all six Future Scope requirements open until implementation, testing, and demonstration evidence are complete.

| # | Mandatory requirement | Current implementation | Final verification still required |
| --- | --- | --- | --- |
| 1 | Express.js migration | Implemented: Express app, route modules, middleware, REST controllers, and centralized errors | Run all API flows against a configured MongoDB instance |
| 2 | MongoDB integration | Implemented: Mongoose user, transaction, budget, goal, and consent models; explicit legacy importer | Start MongoDB, verify restart persistence, and capture evidence |
| 3 | User authentication | Implemented: bcryptjs, JWT, protected routes, per-user queries, token invalidation on logout | Test registration/login/invalid login/token expiry/logout and two-account isolation |
| 4 | Budgets and savings goals | Implemented: monthly/category budgets, recalculated alerts, CRUD goals and progress | Demonstrate 80%/exceeded budgets and goal CRUD using database records |
| 5 | Bank / financial API | In progress: Setu AA server adapter, consent reference storage, configuration status, deduplicating normalized importer | Required: Setu FIU/product onboarding, sandbox credentials and API paths, actual response adapter, consented sandbox test, and evidence. No live connection is claimed until then |
| 6 | ML expense prediction | Implemented: six-month OLS regression, data sufficiency checks, category estimates, walk-forward MAE/MAPE | Run against real user history and include forecast/evaluation screenshots in final demo |

## Evidence to collect before final submission

- [x] `npm test` passes (unit and HTTP smoke tests).
- [x] All JavaScript files pass `node --check`.
- [x] Production dependency audit reports no known vulnerabilities.
- [ ] `npm start` starts with a reachable MongoDB and `/api/health` reports `connected`.
- [ ] Two-account isolation has been manually verified for each user-owned resource and CSV.
- [ ] Transaction, budget, goal, analytics, and CSV acceptance checks are complete.
- [ ] MongoDB records persist after server restart.
- [ ] Setu sandbox steps are complete, or external blocker and supported sandbox evidence are documented honestly.
- [ ] Forecast screenshots show actual input history, estimate, and evaluation metric; no fabricated data is presented as real.
- [ ] Screenshots for sign-in, dashboard, transactions, budgets, goals, analytics, and integration status are included.
- [ ] README and both viva documents reflect the final tested state.
