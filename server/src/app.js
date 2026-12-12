const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth.routes');
const projectRoutes = require('./routes/project.routes');
const resourceRoutes = require('./routes/resource.routes');
const analyticsRoutes = require('./routes/analytics.routes');

/**
 * Builds the Express app without starting it.
 * Kept separate from server.js so tests can import the app directly.
 */
const app = express();

// Behind a hosting proxy (e.g. Render) trust the first X-Forwarded-For hop,
// so rate limiting sees the real client IP instead of the proxy's.
app.set('trust proxy', 1);

// CLIENT_URL may hold several comma-separated origins, e.g. production + preview URLs.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((o) => o.trim());

app.use(helmet()); // security-related HTTP headers
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' })); // parse JSON request bodies
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev')); // log each request
}

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'CloudLedger API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
