import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import { ensureDb } from './middleware/ensureDb.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requireAdmin } from './middleware/requireAdmin.js';
import { requireAuth } from './middleware/requireAuth.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import cvRoutes from './routes/cv.js';
import profileRoutes from './routes/profile.js';

// 1 = connected. No MONGODB_URI and not connected = not configured (locally dev.js connects without one).
function dbStatus() {
  if (mongoose.connection.readyState === 1) return 'connected';
  return process.env.MONGODB_URI ? 'disconnected' : 'not-configured';
}

const app = express();

// Vercel sits in front of us as a proxy: trust it so req.secure / req.ip are the real values.
app.set('trust proxy', 1);
// Don't advertise which framework we run.
app.disable('x-powered-by');

// Parse JSON bodies only. Keeping it JSON-only also blocks cross-site HTML form posts.
app.use(express.json({ limit: '1mb' }));
// Reads the Cookie header into req.cookies (the login token lives in a cookie).
app.use(cookieParser());

const api = express.Router();

// Health check: lets us (and Vercel) confirm the API is alive.
// It never connects to MongoDB (so it stays fast); it only reports the current state.
// On Vercel a fresh instance says 'disconnected' until its first real request connects.
api.get('/health', (req, res) => {
  res.json({ ok: true, db: dbStatus() });
});

// Everything below the health check needs the database.
api.use(ensureDb);

api.use('/auth', authRoutes);
api.use('/profile', profileRoutes);
api.use('/cv', cvRoutes);
// Admins only: the one place that reads other users' data.
api.use('/admin', requireAuth, requireAdmin, adminRoutes);

// Any other /api/* path is an unknown endpoint.
api.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use('/api', api);

// Central error handler must be registered last.
app.use(errorHandler);

export default app;
