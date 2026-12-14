// v5: GET /api/health reports the database state without ever connecting to it.
// This file starts NO database, so mongoose stays disconnected the whole time.
import './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/health without a database', () => {
  let savedUri;
  let savedNodeEnv;

  beforeEach(() => {
    savedUri = process.env.MONGODB_URI;
    savedNodeEnv = process.env.NODE_ENV;
  });

  afterEach(() => {
    if (savedUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = savedUri;
    process.env.NODE_ENV = savedNodeEnv;
  });

  it("says db is 'not-configured' when MONGODB_URI is not set", async () => {
    delete process.env.MONGODB_URI;

    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, db: 'not-configured' });
  });

  it("says db is 'disconnected' (and answers at once, without connecting) when MONGODB_URI is set", async () => {
    // Nothing listens here: if the route tried to connect, it would fail or hang.
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/nothing-here';

    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, db: 'disconnected' });
  });

  it('still answers 200 in production when MONGODB_URI is missing (health needs no database)', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.MONGODB_URI;

    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });
});
