import mongoose from 'mongoose';
import { verifyToken } from '../lib/auth.js';
import { httpError } from '../lib/httpError.js';
import { User } from '../models/User.js';

// Protects a route: only logged-in users get through.
// Sets req.userId (who they are) and req.user (their account, loaded once for the whole request).
export async function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  const payload = token ? verifyToken(token) : null;

  // The token can still be valid after the account was deleted, so load the user to be sure.
  const user = mongoose.isObjectIdOrHexString(payload?.sub)
    ? await User.findById(payload.sub)
    : null;

  // A different tokenVersion means the password changed after this token was issued.
  if (!user || payload.v !== user.tokenVersion) {
    throw httpError(401, 'Please log in');
  }

  req.userId = user.id;
  req.user = user;
  next();
}
