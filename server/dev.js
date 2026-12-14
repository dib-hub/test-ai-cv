// Local development entry point (Vercel uses api/index.js instead).
// Running locally means development mode: full error messages in API responses.
process.env.NODE_ENV ??= 'development';

import fs from 'node:fs';
import path from 'node:path';
import app from './app.js';
import { connectDb } from './db.js';

// Login tokens need a signing secret. To keep local setup painless we use a fixed one when none is set.
// Fixed (not random) so logins survive the restarts `node --watch` does on every save.
// Development only: production must always set its own JWT_SECRET.
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'development') {
  process.env.JWT_SECRET = 'dev-only-secret-change-me';
  console.log('JWT_SECRET not set — using a fixed dev-only secret');
}

// Starts a local MongoDB that keeps its data in .data/mongo, so accounts and profiles
// survive restarts. Returns the connection string and a function to stop it.
async function startLocalMongo() {
  // Dynamic import: this dev-only package is never loaded in production.
  const { MongoMemoryServer } = await import('mongodb-memory-server');

  const dbPath = path.resolve(import.meta.dirname, '..', '.data', 'mongo');
  fs.mkdirSync(dbPath, { recursive: true });

  // wiredTiger writes to disk (the default in-memory engine would forget everything).
  const mongo = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger' },
  });
  console.log('Using local MongoDB in .data/mongo (delete the folder to reset)');

  // doCleanup: false keeps the data folder when we stop.
  return { uri: mongo.getUri(), stop: () => mongo.stop({ doCleanup: false }) };
}

async function start() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    const localMongo = await startLocalMongo();
    uri = localMongo.uri;

    // `node --watch` restarts us with SIGTERM (Ctrl+C sends SIGINT). Stop mongod first,
    // otherwise it keeps its lock on .data/mongo and the next start fails.
    const shutdown = async () => {
      await localMongo.stop();
      process.exit(0);
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  }

  await connectDb(uri); // never log the URI: it can contain a password

  const port = process.env.PORT || 3001;
  app.listen(port, () => {
    console.log(`API running at http://localhost:${port}/api`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
