import './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';

describe('Express app (v0 scaffold)', () => {
  it('answers GET /api/health with 200 and { ok: true }', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /application\/json/);
    // v5: health also reports the database state. This file never connects to MongoDB.
    assert.equal(res.body.ok, true);
    assert.equal(typeof res.body.db, 'string');
  });

  it('returns 404 with { error: "Not found" } for an unknown API route', async () => {
    const res = await request(app).get('/api/does-not-exist');

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
  });

  it('returns 400 with { error: "Invalid JSON body" } when the JSON body is malformed', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad');

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Invalid JSON body' });
  });

  it('never includes a stack trace in error responses', async () => {
    const notFound = await request(app).get('/api/does-not-exist');
    const badJson = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad');

    for (const res of [notFound, badJson]) {
      assert.equal(res.body.stack, undefined);
      assert.doesNotMatch(res.text, /at .+\.js:\d+/);
    }
  });
});
