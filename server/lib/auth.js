import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Cost 10 = 2^10 hashing rounds: slow enough to make guessing expensive, fast enough for a login.
export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export function checkPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
}

// The token holds the user id ("sub" = subject) and the user's tokenVersion ("v").
// The signature stops anyone from editing it.
// We pin the algorithm so a token can't pick a different (weaker) one for itself.
export function signToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, getSecret(), {
    algorithm: 'HS256',
    expiresIn: '7d',
  });
}

// Returns the token's payload ({ sub, v, ... }), or null if it is invalid, edited or expired.
export function verifyToken(token) {
  const secret = getSecret(); // outside try: a missing secret is a server bug, not a bad token
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

const cookieOptions = {
  httpOnly: true, // JavaScript in the page can't read it, so an XSS bug can't steal the login
  sameSite: 'lax', // not sent on cross-site POSTs, which blocks most CSRF attacks
  secure: process.env.NODE_ENV === 'production', // HTTPS-only in production (localhost is plain http)
  path: '/',
};

export function setAuthCookie(res, token) {
  res.cookie('token', token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
}

// The browser only deletes a cookie if the options match the ones it was set with.
export function clearAuthCookie(res) {
  res.clearCookie('token', cookieOptions);
}
