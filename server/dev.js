// Local development entry point (Vercel uses api/index.js instead).
// Running locally means development mode: full error messages in API responses.
process.env.NODE_ENV ??= 'development';

import app from './app.js';
import { connectDb } from './db.js';

async function start() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    // Dynamic import: this dev-only package is never loaded in production.
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('Using in-memory MongoDB — data resets on restart');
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
