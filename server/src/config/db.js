const mongoose = require('mongoose');

let memoryServer = null;
let usingMemoryDB = false;

async function connectDB(uriOverride) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/auctionhub';
  mongoose.set('strictQuery', true);

  if (process.env.USE_MEMORY_DB === 'true' && !uriOverride) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    usingMemoryDB = true;
    await mongoose.connect(uri);
    console.log('[DB] Running with embedded MongoMemoryServer');
    return mongoose.connection;
  }

  const isLocalUri = uri.includes('127.0.0.1') || uri.includes('localhost');

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isLocalUri ? 3000 : 10000,
    });
    usingMemoryDB = false;
    console.log(`[DB] Connected to MongoDB: ${uri.includes('mongodb.net') ? 'MongoDB Atlas' : uri}`);
    return mongoose.connection;
  } catch (err) {
    if (!uriOverride && isLocalUri) {
      console.warn('[DB] Local MongoDB not reachable on 127.0.0.1:27017. Falling back to embedded MongoMemoryServer...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri();
      usingMemoryDB = true;
      await mongoose.connect(uri);
      console.log('[DB] Connected to embedded MongoMemoryServer (demo mode)');
      return mongoose.connection;
    }
    throw err;
  }
}

function isUsingMemoryDB() {
  return usingMemoryDB;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  usingMemoryDB = false;
}

module.exports = { connectDB, disconnectDB, isUsingMemoryDB };
