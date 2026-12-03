const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const fileRoutes = require('./routes/files');
const analysisRoutes = require('./routes/analysis');
const workbookRoutes = require('./routes/workbook');
const assistantRoutes = require('./routes/assistant');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

app.use(helmet());
const allowedOrigins = new Set(
  (process.env.WEB_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const localDevelopmentOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
]);
app.use(
  cors({
    origin(origin, callback) {
      const localDevelopmentOrigin =
        process.env.NODE_ENV !== 'production' && localDevelopmentOrigins.has(origin);
      if (!origin || allowedOrigins.has(origin) || localDevelopmentOrigin) return callback(null, true);
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());

app.get('/', (req, res) => {
  res.json({ service: 'SheetPilot API', status: 'ok', health: '/health' });
});

// Health check: API, database aur analyzer chal rahe hain ya nahi
app.get('/health', async (req, res) => {
  const mongo = mongoose.connection.readyState === 1 ? 'up' : 'down';

  let analyzer = 'down';
  try {
    const r = await fetch(`${process.env.ANALYZER_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (r.ok) analyzer = 'up';
  } catch (err) {
    // analyzer band hai, "down" hi rahega
  }

  const ok = mongo === 'up' && analyzer === 'up';
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', mongo, analyzer });
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/files', fileRoutes);
app.use('/files', analysisRoutes);
app.use('/files', workbookRoutes);
app.use('/files', assistantRoutes);
app.use('/dashboard', dashboardRoutes);

// 404 aur central error handler
app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

module.exports = app;
