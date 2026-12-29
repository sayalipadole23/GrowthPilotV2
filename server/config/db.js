const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  mongoose.set('strictQuery', true);

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (globalThis.__gpMongoosePromise) {
    return globalThis.__gpMongoosePromise;
  }

  let uri = env.MONGODB_URI;
  if (env.USE_MEMORY_DB) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'growthpilot' },
    });
    uri = memoryServer.getUri();
    console.warn('[DB] Embedded dev MongoDB active (data resets when server stops). Set MONGODB_URI for persistent storage.');
  }

  globalThis.__gpMongoosePromise = mongoose
    .connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 10000,
    })
    .then(async (conn) => {
      console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
      if (env.USE_MEMORY_DB) {
        const { seedDefaults } = require('../utils/seedDefaults');
        await seedDefaults();
      }
      return conn;
    })
    .catch((err) => {
      globalThis.__gpMongoosePromise = null;
      console.error('[DB] MongoDB connection failed:', err.message);
      throw err;
    });

  return globalThis.__gpMongoosePromise;
}

module.exports = connectDB;
