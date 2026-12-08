require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const authRoutes = require('./src/routes/authRoutes');
const transactionRoutes = require('./src/routes/transactionRoutes');
const budgetRoutes = require('./src/routes/budgetRoutes');
const goalRoutes = require('./src/routes/goalRoutes');
const analyticsRoutes = require('./src/routes/analyticsRoutes');
const integrationRoutes = require('./src/routes/integrationRoutes');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');

const app = express();
const port = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'frontend')));
app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));

app.get('/api/health', (request, response) => {
  const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  response.status(database === 'connected' ? 200 : 503).json({
    status: 'ok',
    database
  });
});
app.use('/api', (request, response, next) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({
      message: 'Database is unavailable. Start MongoDB and check MONGODB_URI in .env.'
    });
  }
  return next();
});
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/integrations', integrationRoutes);
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  if (!process.env.JWT_SECRET
      || process.env.JWT_SECRET.length < 32
      || process.env.JWT_SECRET.startsWith('replace-this-with')) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 characters.');
  }

  const server = app.listen(port, () => {
    console.log(`Personal Finance Dashboard is running at http://localhost:${port}`);
  });

  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set. The dashboard is open, but database-backed features are unavailable.');
    return server;
  }

  async function connectToDatabase() {
    if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) return;
    try {
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
      console.log('Connected to MongoDB.');
    } catch (error) {
      console.error(`MongoDB is unavailable: ${error.message}`);
      const retryTimer = setTimeout(connectToDatabase, 10000);
      retryTimer.unref();
    }
  }

  connectToDatabase();
  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };
