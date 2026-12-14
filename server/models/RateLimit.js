import mongoose from 'mongoose';

// One counter per key, e.g. "ai:<userId>" or "login:<email>".
// Stored in MongoDB, not in memory: on Vercel every function instance has its own memory,
// so an in-memory counter would reset on every cold start and differ between instances.
const rateLimitSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  resetAt: { type: Date, required: true }, // when this window ends and counting starts again
});

// TTL index: MongoDB deletes each counter by itself once resetAt has passed
// (its cleanup runs about once a minute, so the middleware also ignores expired counters).
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.model('RateLimit', rateLimitSchema);
