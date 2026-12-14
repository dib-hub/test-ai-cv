import mongoose from 'mongoose';

// On Vercel the same function instance can handle many requests, so we keep
// one connection promise and reuse it instead of reconnecting every time.
let connectionPromise = null;

export async function connectDb(uri) {
  if (!uri) {
    throw new Error('connectDb: MongoDB connection string is missing (set MONGODB_URI)');
  }

  // 1 = connected: nothing to do.
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri).catch((err) => {
      // Allow a retry on the next request instead of caching the failure.
      connectionPromise = null;
      throw err;
    });
  }

  await connectionPromise;
  return mongoose.connection;
}
