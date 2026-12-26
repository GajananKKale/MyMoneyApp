const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { seedUserDefaults } = require('../utils/seed');
const schemas = require('../schemas');

const router = express.Router();

const sign = (id) => jwt.sign({ sub: String(id) }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '30d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

router.post('/register', asyncHandler(async (req, res) => {
  const d = schemas.register.parse(req.body);
  if (await User.findOne({ email: d.email })) throw new HttpError(409, 'That email is already registered');
  const passwordHash = await bcrypt.hash(d.password, 12);
  const user = await User.create({ name: d.name, email: d.email, passwordHash });
  await seedUserDefaults(user._id);
  res.status(201).json({ token: sign(user._id), user: publicUser(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const d = schemas.login.parse(req.body);
  const user = await User.findOne({ email: d.email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(d.password, user.passwordHash));
  if (!ok) throw new HttpError(401, 'Invalid email or password');
  res.json({ token: sign(user._id), user: publicUser(user) });
}));

router.get('/me', auth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Account not found');
  res.json({ user: publicUser(user) });
}));

module.exports = router;
