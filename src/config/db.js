const mongoose = require('mongoose');

const { hasDatabaseName } = require('../utils/uri');

async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri || uri.includes('<db_password>') || uri.includes('<password>')) {
    throw new Error('MONGODB_URI is missing or still has the <password> placeholder. Edit your .env file.');
  }
  // no database name in the URL would silently use a database called "test"; use "mymoney" instead
  const options = { serverSelectionTimeoutMS: 15000 };
  if (!hasDatabaseName(uri)) options.dbName = process.env.DB_NAME || 'mymoney';
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(uri, options);
  } catch (err) {
    console.error('\nCould not connect to MongoDB Atlas. Common causes:');
    console.error(' 1. Wrong password in MONGODB_URI (special characters must be URL-encoded)');
    console.error(' 2. Atlas > Network Access does not allow your IP (use 0.0.0.0/0 while testing)');
    console.error(' 3. The database user does not exist (Atlas > Database Access)\n');
    throw err;
  }
  console.log(`MongoDB connected (database: ${mongoose.connection.name})`);
}

module.exports = connectDB;
