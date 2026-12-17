// Local development entry point (Vercel uses api/index.js instead).
// Running locally means development mode: full error messages in API responses.
process.env.NODE_ENV ??= 'development';

import app from './app.js';
import { connectDb } from './db.js';
import { startLocalMongo } from './lib/localMongo.js';

// Login tokens need a signing secret. To keep local setup painless we use a fixed one when none is set.
// Fixed (not random) so logins survive the restarts `node --watch` does on every save.
// Development only: production must always set its own JWT_SECRET.
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'development') {
  process.env.JWT_SECRET = 'dev-only-secret-change-me';
  console.log('JWT_SECRET not set — using a fixed dev-only secret');
}

async function start() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    const localMongo = await startLocalMongo();
    console.log('Using local MongoDB in .data/mongo (delete the folder to reset)');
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
