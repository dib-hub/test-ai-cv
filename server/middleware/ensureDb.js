import { connectDb } from '../db.js';

// Makes sure MongoDB is connected before a route runs.
// On Vercel this connects on a cold start and reuses the connection afterwards.
// Locally, server/dev.js has already connected (Atlas or in-memory), so this is a no-op.
export async function ensureDb(req, res, next) {
  const uri = process.env.MONGODB_URI;

  if (uri) {
    await connectDb(uri);
  } else if (process.env.NODE_ENV === 'production') {
    // Fail loudly instead of letting queries hang until they time out.
    throw new Error('MONGODB_URI is not set');
  }

  next();
}
