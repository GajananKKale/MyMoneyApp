const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError } = require('../utils/httpError');

/** Every protected route runs this first. No valid login = no data. */
module.exports = async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Please log in');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Session expired, please log in again');
    }
    // a token for a deleted account must stop working
    if (!(await User.exists({ _id: payload.sub }))) throw new HttpError(401, 'Account not found, please log in again');
    req.userId = payload.sub;
    next();
  } catch (err) {
    next(err);
  }
};
