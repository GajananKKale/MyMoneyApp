const { HttpError } = require('../utils/httpError');

// MongoDB operators start with "$". No legitimate request from our app contains such keys,
// so any request that does is rejected before it reaches a query.
function hasOperatorKeys(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return false;
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) return true;
    if (hasOperatorKeys(value[key], depth + 1)) return true;
  }
  return false;
}

function noSqlGuard(req, res, next) {
  if (hasOperatorKeys(req.body) || hasOperatorKeys(req.query) || hasOperatorKeys(req.params)) {
    return next(new HttpError(400, 'Invalid request'));
  }
  next();
}

module.exports = { noSqlGuard, hasOperatorKeys };
