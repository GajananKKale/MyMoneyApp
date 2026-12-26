require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./src/config/db');
const { ensureJwtSecret } = require('./src/config/secret');
const auth = require('./src/middleware/auth');
const { noSqlGuard } = require('./src/middleware/noSqlGuard');
const { notFound, errorHandler } = require('./src/middleware/error');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // needed behind Render / Railway / Heroku proxies
app.set('query parser', 'simple'); // plain ?key=value only, no nested objects
app.use(helmet());

const origins = (process.env.CLIENT_ORIGIN || '*').split(',').map((s) => s.trim());
app.use(cors({ origin: origins.includes('*') ? true : origins }));
app.use(express.json({ limit: '1mb' }));
app.use(noSqlGuard);

// general protection against floods, plus a much stricter limit on login/register
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests. Slow down.' } }));
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date() }));

app.use('/api/auth', require('./src/routes/auth'));
// everything below needs a valid login, and every query is filtered by that user's id
app.use('/api/accounts', auth, require('./src/routes/accounts'));
app.use('/api/categories', auth, require('./src/routes/categories'));
app.use('/api/transactions', auth, require('./src/routes/transactions'));
app.use('/api/budgets', auth, require('./src/routes/budgets'));
app.use('/api/reports', auth, require('./src/routes/reports'));
app.use('/api/data', auth, require('./src/routes/data'));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
(async () => {
  await connectDB();
  await ensureJwtSecret();
  app.listen(PORT, '0.0.0.0', () => console.log(`API running on port ${PORT}`));
})().catch((err) => {
  console.error('Could not start:', err.message);
  process.exit(1);
});
