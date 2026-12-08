const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function createToken(user) {
  return jwt.sign({ version: user.tokenVersion }, process.env.JWT_SECRET, {
    subject: String(user._id),
    expiresIn: '7d'
  });
}

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email };
}

async function register(request, response) {
  const { name, email, password } = request.body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return response.status(400).json({ message: 'Name must be between 2 and 60 characters.' });
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return response.status(400).json({ message: 'Enter a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return response.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return response.status(409).json({ message: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
  return response.status(201).json({ token: createToken(user), user: publicUser(user) });
}

async function login(request, response) {
  const { email, password } = request.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return response.status(400).json({ message: 'Enter your email and password.' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await user.verifyPassword(password))) {
    return response.status(401).json({ message: 'Email or password is incorrect.' });
  }
  return response.json({ token: createToken(user), user: publicUser(user) });
}

async function currentUser(request, response) {
  const user = await User.findById(request.userId);
  if (!user) return response.status(401).json({ message: 'Account no longer exists. Please sign in again.' });
  return response.json({ user: publicUser(user) });
}

async function logout(request, response) {
  await User.findByIdAndUpdate(request.userId, { $inc: { tokenVersion: 1 } });
  return response.status(204).end();
}

module.exports = { currentUser, login, logout, register };
