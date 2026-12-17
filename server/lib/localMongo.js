// Local development database, used when MONGODB_URI is not set.
// Shared by server/dev.js and scripts/make-admin.mjs. Never used in production.
import fs from 'node:fs';
import path from 'node:path';

// Starts a local MongoDB that keeps its data in .data/mongo, so accounts and profiles
// survive restarts. Returns the connection string and a function to stop it.
// Only one process can use the folder at a time (MongoDB locks it).
export async function startLocalMongo() {
  // Dynamic import: this dev-only package is never loaded in production.
  const { MongoMemoryServer } = await import('mongodb-memory-server');

  const dbPath = path.resolve(import.meta.dirname, '..', '..', '.data', 'mongo');
  fs.mkdirSync(dbPath, { recursive: true });

  // wiredTiger writes to disk (the default in-memory engine would forget everything).
  const mongo = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger' },
  });

  // doCleanup: false keeps the data folder when we stop.
  return { uri: mongo.getUri(), stop: () => mongo.stop({ doCleanup: false }) };
}
