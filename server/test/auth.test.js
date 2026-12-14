import { useTestDb } from './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { PASSWORD, registerAgent, tokenCookie, containsKey } from './authHelpers.js';

useTestDb();

const INVALID_LOGIN = 'Invalid email or password';

describe('POST /api/auth/register', () => {
  it('creates an account and answers 201 with { user: { id, email } }', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 201);
    assert.deepEqual(Object.keys(res.body), ['user']);
    assert.equal(typeof res.body.user.id, 'string');
    assert.equal(res.body.user.email, 'ayesha@example.com');
  });

  it('stores the email trimmed and lower-cased', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: '  Ayesha@Example.COM ', password: PASSWORD });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'ayesha@example.com');
  });

  it('sets a token cookie that is HttpOnly and SameSite=Lax', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    const cookie = tokenCookie(res);
    assert.ok(cookie, 'expected a token cookie');
    assert.match(cookie, /;\s*HttpOnly/i);
    assert.match(cookie, /;\s*SameSite=Lax/i);
    assert.match(cookie, /;\s*Path=\//i);
  });

  it('never includes passwordHash in the response', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(containsKey(res.body, 'passwordHash'), false);
    assert.doesNotMatch(res.text, /passwordHash/);
  });

  it('rejects a second account with the same email in a different case (409)', async () => {
    await registerAgent('ayesha@example.com');

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'AYESHA@example.com', password: PASSWORD });

    assert.equal(res.status, 409);
    assert.deepEqual(res.body, { error: 'An account with this email already exists' });
  });

  it('rejects a password shorter than 8 characters with a 400 error message', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: 'short' });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
    assert.ok(res.body.error.length > 0);
  });

  it('rejects an invalid email with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: PASSWORD });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
  });

  it('rejects a password longer than 72 bytes, even if it is only 25 characters', async () => {
    // '€' is 3 bytes in UTF-8, so 25 of them = 75 bytes. bcrypt would silently cut it at 72.
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: '€'.repeat(25) });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Password must be at most 72 bytes' });
  });

  it('accepts a password of exactly 72 bytes', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: '€'.repeat(24) });

    assert.equal(res.status, 201);
  });

  it('does not set a cookie when registration fails', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: PASSWORD });

    assert.equal(tokenCookie(res), undefined);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password and sets the token cookie', async () => {
    await registerAgent('ayesha@example.com');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'ayesha@example.com');
    assert.equal(containsKey(res.body, 'passwordHash'), false);
    const cookie = tokenCookie(res);
    assert.ok(cookie, 'expected a token cookie');
    assert.match(cookie, /HttpOnly/i);
  });

  it('accepts the email in any case', async () => {
    await registerAgent('ayesha@example.com');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ' Ayesha@Example.com', password: PASSWORD });

    assert.equal(res.status, 200);
  });

  it('answers 401 "Invalid email or password" for a wrong password', async () => {
    await registerAgent('ayesha@example.com');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: 'wrong-password' });

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: INVALID_LOGIN });
    assert.equal(tokenCookie(res), undefined);
  });

  it('answers 401 with the identical message for an unknown email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: INVALID_LOGIN });
  });
});

describe('GET /api/auth/me', () => {
  it('answers 401 "Please log in" without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('answers 401 for a garbage token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=not-a-jwt');

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('answers 401 for a token signed with the wrong secret', async () => {
    const { user } = await registerAgent('ayesha@example.com');
    // Right payload shape ({ sub, v }), wrong secret: only the signature is at fault.
    const forged = jwt.sign({ sub: user.id, v: 0 }, 'attacker-secret', {
      algorithm: 'HS256',
      expiresIn: '7d',
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${forged}`);

    assert.equal(res.status, 401);
  });

  it('answers 401 for a valid token whose user no longer exists', async () => {
    const ghostId = new mongoose.Types.ObjectId().toString();
    // Otherwise perfectly valid: right secret, HS256, v = 0 (a new user's tokenVersion).
    const token = jwt.sign({ sub: ghostId, v: 0 }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${token}`);

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('accepts a hand-made token with the right secret, HS256 and the current v', async () => {
    // Control for the two tests below: proves hand-made tokens work when nothing is wrong.
    const { user } = await registerAgent('ayesha@example.com');
    const token = jwt.sign({ sub: user.id, v: 0 }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'ayesha@example.com');
  });

  it('answers 401 for a token whose v no longer matches the user (stale token)', async () => {
    const { agent, user } = await registerAgent('ayesha@example.com');
    const staleToken = jwt.sign({ sub: user.id, v: 0 }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });
    // Changing the password bumps tokenVersion from 0 to 1.
    const change = await agent
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'brand-new-pass' });
    assert.equal(change.status, 200);

    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${staleToken}`);

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('answers 401 for a token signed with HS512, even with the right secret', async () => {
    const { user } = await registerAgent('ayesha@example.com');
    const token = jwt.sign({ sub: user.id, v: 0 }, process.env.JWT_SECRET, {
      algorithm: 'HS512',
      expiresIn: '7d',
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${token}`);

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('returns the logged-in user after login', async () => {
    await registerAgent('ayesha@example.com');
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'ayesha@example.com', password: PASSWORD });

    const res = await agent.get('/api/auth/me');

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'ayesha@example.com');
    assert.equal(typeof res.body.user.id, 'string');
    assert.equal(containsKey(res.body, 'passwordHash'), false);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the token cookie so /me answers 401 afterwards', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent.post('/api/auth/logout');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
    const cookie = tokenCookie(res);
    assert.ok(cookie, 'expected a Set-Cookie that clears the token');
    assert.match(cookie, /Expires=Thu, 01 Jan 1970|Max-Age=0/i);

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 401);
  });

  it('works even when nobody is logged in', async () => {
    const res = await request(app).post('/api/auth/logout');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });
});

describe('PUT /api/auth/password', () => {
  it('requires login (401)', async () => {
    const res = await request(app)
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'brand-new-pass' });

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Please log in' });
  });

  it('rejects a wrong current password with 400', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent
      .put('/api/auth/password')
      .send({ currentPassword: 'not-my-password', newPassword: 'brand-new-pass' });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Current password is incorrect' });
  });

  it('rejects a new password shorter than 8 characters with 400', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'short' });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
  });

  it('rejects a new password longer than 72 bytes, even if it is only 25 characters', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    // '€' is 3 bytes in UTF-8, so 25 of them = 75 bytes.
    const newPassword = '€'.repeat(25);

    const res = await agent
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'New password must be at most 72 bytes' });
  });

  it('switches the password: the old one stops working and the new one works', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const change = await agent
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'brand-new-pass' });
    assert.equal(change.status, 200);
    assert.deepEqual(change.body, { ok: true });

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: 'brand-new-pass' });
    assert.equal(newLogin.status, 200);
  });

  it('logs out other devices but keeps the current one logged in', async () => {
    // Agent B logged in earlier as the same user, e.g. on another laptop.
    const { agent: agentA } = await registerAgent('ayesha@example.com');
    const agentB = request.agent(app);
    const login = await agentB
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });
    assert.equal(login.status, 200);

    const change = await agentA
      .put('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'brand-new-pass' });
    assert.equal(change.status, 200);
    assert.ok(tokenCookie(change), 'expected a fresh token cookie for the current client');

    assert.equal((await agentB.get('/api/auth/me')).status, 401);
    assert.equal((await agentA.get('/api/auth/me')).status, 200);
  });
});
