import express from 'express';
import { ensureDb } from './middleware/ensureDb.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Vercel sits in front of us as a proxy: trust it so req.secure / req.ip are the real values.
app.set('trust proxy', 1);
// Don't advertise which framework we run.
app.disable('x-powered-by');

// Parse JSON bodies only. Keeping it JSON-only also blocks cross-site HTML form posts.
app.use(express.json({ limit: '1mb' }));

const api = express.Router();

// Health check: lets us (and Vercel) confirm the API is alive. No database needed.
api.get('/health', (req, res) => {
  res.json({ ok: true });
});

// Everything below the health check needs the database.
api.use(ensureDb);

// Route groups (auth, profile, cv) are mounted here from v1 onwards.

// Any other /api/* path is an unknown endpoint.
api.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use('/api', api);

// Central error handler must be registered last.
app.use(errorHandler);

export default app;
