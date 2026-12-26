const crypto = require('crypto');
const mongoose = require('mongoose');

/**
 * Login tokens need a secret key. You do NOT have to create one: if JWT_SECRET is not set
 * in .env, a strong random key is generated once and stored in your own database
 * (collection "app_config"), so it stays the same after restarts and on every server.
 */
async function ensureJwtSecret() {
  const fromEnv = (process.env.JWT_SECRET || '').trim();
  if (fromEnv) {
    if (fromEnv.length < 32) throw new Error('JWT_SECRET in .env must be at least 32 characters (or remove it to auto-generate one).');
    return;
  }
  const col = mongoose.connection.db.collection('app_config');
  const candidate = crypto.randomBytes(48).toString('hex');
  // $setOnInsert makes this safe even if two servers start at the same moment
  const res = await col.findOneAndUpdate(
    { _id: 'jwt_secret' },
    { $setOnInsert: { value: candidate, createdAt: new Date() } },
    { upsert: true, returnDocument: 'after' }
  );
  const doc = res && res.value !== undefined ? res.value : res;
  process.env.JWT_SECRET = doc && doc.value ? doc.value : candidate;
}

module.exports = { ensureJwtSecret };
