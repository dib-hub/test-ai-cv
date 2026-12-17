import express from 'express';
import { z } from 'zod';
import {
  checkPassword,
  clearAuthCookie,
  hashPassword,
  setAuthCookie,
  signToken,
} from '../lib/auth.js';
import { httpError } from '../lib/httpError.js';
import { loginLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { User } from '../models/User.js';

const router = express.Router();

// bcrypt only uses the first 72 *bytes* of a password, so we cap it there.
// Bytes, not characters: an emoji or an Urdu letter takes 2–4 bytes each.
const fitsBcrypt = (value) => Buffer.byteLength(value, 'utf8') <= 72;

function password(label) {
  return z
    .string({ error: `${label} is required` })
    .min(8, `${label} must be at least 8 characters`)
    .max(72, `${label} must be at most 72 characters`)
    .refine(fitsBcrypt, `${label} must be at most 72 bytes`);
}

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Please enter a valid email').max(254, 'Email is too long'));

const credentialsSchema = z.object({ email, password: password('Password') });

const changePasswordSchema = z.object({
  currentPassword: z
    .string({ error: 'Current password is required' })
    .min(1, 'Current password is required')
    .max(72, 'Current password is incorrect')
    .refine(fitsBcrypt, 'Current password must be at most 72 bytes'),
  newPassword: password('New password'),
});

// Only these fields go to the client.
function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role };
}

function logIn(res, user) {
  setAuthCookie(res, signToken(user));
}

router.post('/register', validate(credentialsSchema), async (req, res) => {
  const { email, password } = req.body;

  if (await User.exists({ email })) {
    throw httpError(409, 'An account with this email already exists');
  }

  let user;
  try {
    user = await User.create({ email, passwordHash: await hashPassword(password) });
  } catch (err) {
    // 11000 = duplicate key: two sign-ups with the same email at the same moment.
    if (err.code === 11000) throw httpError(409, 'An account with this email already exists');
    throw err;
  }

  logIn(res, user);
  res.status(201).json({ user: publicUser(user) });
});

// Used when the email doesn't exist, so we still spend the same time on a bcrypt check.
// Otherwise "unknown email" would answer faster than "wrong password", leaking who has an account.
// It is a precomputed bcrypt hash (cost 10, same as real ones) of a random throwaway string.
const DUMMY_HASH = '$2b$10$DhUaS4lJMZjvZD5kh5QwTukCvhik8Q6c/uTeaRRpzgKUamW20bZuq';

router.post('/login', validate(credentialsSchema), async (req, res) => {
  const { email, password } = req.body;
  // After 10 wrong passwords for one email, logins for it pause for 15 minutes.
  await loginLimit.check(req, res);
  const user = await User.findOne({ email });

  const passwordOk = await checkPassword(password, user?.passwordHash ?? DUMMY_HASH);

  // Same message for both cases, for the same reason.
  if (!user || !passwordOk) {
    await loginLimit.count(req); // only failed attempts count towards the limit
    throw httpError(401, 'Invalid email or password');
  }

  logIn(res, user);
  res.json({ user: publicUser(user) });
});

// No requireAuth: logging out should always work, even with an expired cookie.
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// requireAuth already loaded the user, so no second database lookup here.
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put('/password', requireAuth, validate(changePasswordSchema), async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = req.user; // loaded by requireAuth (includes passwordHash)

  if (!(await checkPassword(currentPassword, user.passwordHash))) {
    throw httpError(400, 'Current password is incorrect');
  }

  user.passwordHash = await hashPassword(newPassword);
  // Bumping the version logs out every other device: their tokens carry the old number.
  user.tokenVersion += 1;
  await user.save();

  // Give this device a fresh token with the new version, so it stays logged in.
  logIn(res, user);
  res.json({ ok: true });
});

export default router;
