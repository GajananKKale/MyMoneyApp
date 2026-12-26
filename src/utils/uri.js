// True if a MongoDB connection string already names a database.
function hasDatabaseName(uri) {
  const m = String(uri).match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return !!(m && m[1]);
}
module.exports = { hasDatabaseName };
