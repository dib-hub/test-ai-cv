import { httpError } from '../lib/httpError.js';
import { RateLimit } from '../models/RateLimit.js';

// AI calls cost money: each user gets this many per window.
const AI_MAX_REQUESTS = 20;
const AI_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

// Slows down password guessing: this many wrong passwords per email per window.
const LOGIN_MAX_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Adds 1 to the counter for `key` and returns it ({ count, resetAt }).
// $inc with upsert is atomic: two requests at the same moment can't both read "19".
async function countHit(key, windowMs) {
  const now = new Date();
  // The window is over: start from zero (the TTL index may not have deleted it yet).
  await RateLimit.deleteOne({ key, resetAt: { $lte: now } });

  const increment = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { resetAt: new Date(now.getTime() + windowMs) } },
      { upsert: true, returnDocument: 'after' },
    );

  try {
    return await increment();
  } catch (err) {
    // 11000 = duplicate key: two first requests raced to create the counter. It exists now.
    if (err.code !== 11000) throw err;
    return increment();
  }
}

// 429 Too Many Requests, plus Retry-After (in seconds) so clients know when to try again.
function refuse(res, entry, message) {
  const seconds = Math.max(1, Math.ceil((entry.resetAt.getTime() - Date.now()) / 1000));
  res.set('Retry-After', String(seconds));
  throw httpError(429, message);
}

/**
 * rateLimit({ name, max, windowMs, key, message }) creates a limiter with three helpers:
 * - use(req, res):   count this request; throws a 429 once there were more than `max`.
 * - check(req, res): throws a 429 if the limit is already reached, without counting.
 * - count(req):      count one more, without checking (e.g. a failed login).
 * Routes call them at the exact moment that matters, e.g. right before the AI call,
 * so requests refused for other reasons never use up the limit.
 */
export function rateLimit({ name, max, windowMs, key, message }) {
  const idFor = (req) => `${name}:${key(req)}`;

  return {
    async use(req, res) {
      const entry = await countHit(idFor(req), windowMs);
      if (entry.count > max) refuse(res, entry, message);
    },

    async check(req, res) {
      const entry = await RateLimit.findOne({ key: idFor(req), resetAt: { $gt: new Date() } });
      if (entry && entry.count >= max) refuse(res, entry, message);
    },

    count(req) {
      return countHit(idFor(req), windowMs);
    },
  };
}

// AI requests, per user (key "ai:<userId>"). Needs requireAuth first.
export const aiLimit = rateLimit({
  name: 'ai',
  max: AI_MAX_REQUESTS,
  windowMs: AI_WINDOW_MS,
  key: (req) => req.userId,
  message: "You've used the AI a lot in the last few minutes — please wait a bit and try again.",
});

// Failed logins, per email (key "login:<email>"). Runs after validate(), so the email is
// already trimmed + lower-cased. Kept simple: a successful login doesn't reset the counter;
// old failures simply expire with the window.
export const loginLimit = rateLimit({
  name: 'login',
  max: LOGIN_MAX_FAILURES,
  windowMs: LOGIN_WINDOW_MS,
  key: (req) => req.body.email,
  message: 'Too many login attempts. Please wait 15 minutes.',
});
