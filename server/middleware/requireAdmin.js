import { httpError } from '../lib/httpError.js';

// Only admins get through. Runs after requireAuth, which loaded req.user.
// The role comes from the database on every request, never from the token,
// so removing someone's admin role takes effect immediately.
export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    throw httpError(403, 'Admins only');
  }
  next();
}
