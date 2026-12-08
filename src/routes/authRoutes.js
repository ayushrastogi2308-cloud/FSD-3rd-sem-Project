const express = require('express');
const rateLimit = require('express-rate-limit');
const authenticate = require('../middleware/authenticate');
const { currentUser, login, logout, register } = require('../controllers/authController');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' }
});

router.post('/register', loginLimiter, register);
router.post('/login', loginLimiter, login);
router.get('/me', authenticate, currentUser);
router.post('/logout', authenticate, logout);

module.exports = router;
