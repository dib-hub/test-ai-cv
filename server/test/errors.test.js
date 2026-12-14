import './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import vercelHandler from '../../api/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { ensureDb } from '../middleware/ensureDb.js';
import { httpError } from '../lib/httpError.js';

// A tiny fake Express `res` that remembers what the handler sent.
function fakeRes() {
  const res = { statusCode: null, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
}

// Run the error handler with `err` and return the fake response.
function handle(err) {
  const res = fakeRes();
  errorHandler(err, {}, res, () => {});
  return res;
}

// Create an error with extra fields (status, expose, ...).
function errorWith(message, fields) {
  return Object.assign(new Error(message), fields);
}

describe('errorHandler in production', () => {
  let savedNodeEnv;

  beforeEach((t) => {
    savedNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    // 5xx errors are logged on purpose; keep test output quiet.
    t.mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = savedNodeEnv;
  });

  it('hides the message of a plain Error behind a generic 500', () => {
    const res = handle(new Error('connection to db-cluster-0 refused'));

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: 'Something went wrong' });
  });

  it('keeps a 4xx status but hides its message when the error is not marked expose', () => {
    const res = handle(errorWith('internal validation detail', { status: 422 }));

    assert.equal(res.statusCode, 422);
    assert.deepEqual(res.body, { error: 'Something went wrong' });
  });

  it('shows the message of an error created with httpError', () => {
    const res = handle(httpError(409, 'Email taken'));

    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, { error: 'Email taken' });
  });

  it('shows the message of a 503 error marked expose', () => {
    const res = handle(
      errorWith('AI is busy, retry in a few seconds', { status: 503, expose: true }),
    );

    assert.equal(res.statusCode, 503);
    assert.deepEqual(res.body, { error: 'AI is busy, retry in a few seconds' });
  });

  it('uses statusCode when status is missing', () => {
    const res = handle(errorWith('Too large', { statusCode: 413, expose: true }));

    assert.equal(res.statusCode, 413);
    assert.deepEqual(res.body, { error: 'Too large' });
  });

  it('falls back to 500 when the status is not a number', () => {
    const res = handle(errorWith('weird', { status: 'abc' }));

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: 'Something went wrong' });
  });

  it('falls back to 500 when the status is not an error code (200)', () => {
    const res = handle(errorWith('not really an error', { status: 200 }));

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: 'Something went wrong' });
  });
});

describe('errorHandler in development', () => {
  let savedNodeEnv;

  beforeEach((t) => {
    savedNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    t.mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = savedNodeEnv;
  });

  it('shows the raw message of a plain Error to help debugging', () => {
    const res = handle(new Error('connection to db-cluster-0 refused'));

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: 'connection to db-cluster-0 refused' });
  });
});

describe('ensureDb without MONGODB_URI', () => {
  let savedNodeEnv;
  let savedUri;

  beforeEach(() => {
    savedNodeEnv = process.env.NODE_ENV;
    savedUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
  });

  afterEach(() => {
    // Assigning undefined to process.env would store the string "undefined".
    for (const [key, value] of [
      ['NODE_ENV', savedNodeEnv],
      ['MONGODB_URI', savedUri],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('fails loudly with "MONGODB_URI is not set" in production', async () => {
    process.env.NODE_ENV = 'production';
    let nextCalled = false;

    await assert.rejects(
      async () =>
        ensureDb({}, {}, () => {
          nextCalled = true;
        }),
      { message: 'MONGODB_URI is not set' },
    );
    assert.equal(nextCalled, false);
  });

  it('calls next() outside production (local dev already connected)', async () => {
    process.env.NODE_ENV = 'development';
    let nextCalls = 0;

    await ensureDb({}, {}, () => {
      nextCalls += 1;
    });

    assert.equal(nextCalls, 1);
  });
});

describe('app hardening', () => {
  it('does not send an X-Powered-By header', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('exports the same Express app from api/index.js for Vercel', () => {
    assert.equal(vercelHandler, app);
  });
});
