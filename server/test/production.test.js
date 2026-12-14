// v5 production hardening: a missing secret or database URL must fail loudly in the
// server log, but the user only ever sees a generic 500.
import { useTestDb, startTestDb } from './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { reasoningSettings } from '../lib/groq.js';
import { registerAgent, PASSWORD } from './authHelpers.js';

useTestDb();

const GENERIC = { error: 'Something went wrong' };
const ENV_NAMES = ['NODE_ENV', 'MONGODB_URI', 'JWT_SECRET'];

// Everything console.error was called with, as one string (to search the log).
function loggedText(consoleError) {
  return consoleError.mock.calls
    .flatMap((call) => call.arguments)
    .map((arg) => (arg instanceof Error ? `${arg.message}\n${arg.stack}` : String(arg)))
    .join('\n');
}

// Save every env variable we touch before each test and put it back afterwards,
// so other tests in this file still run with the normal test settings.
let savedEnv;
let consoleError;
beforeEach((t) => {
  savedEnv = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));
  // 5xx errors are logged on purpose; keep test output quiet but remember the calls.
  consoleError = t.mock.method(console, 'error', () => {});
});
afterEach(() => {
  for (const name of ENV_NAMES) {
    if (savedEnv[name] === undefined) delete process.env[name];
    else process.env[name] = savedEnv[name];
  }
});

describe('GET /api/health with the test database up', () => {
  it("says db is 'connected'", async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, db: 'connected' });
  });
});

describe('production without MONGODB_URI', () => {
  it('answers a protected route with a generic 500, not the internal message', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    process.env.NODE_ENV = 'production';
    delete process.env.MONGODB_URI;

    const res = await agent.get('/api/profile');

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, GENERIC);
    assert.doesNotMatch(res.text, /MONGODB_URI/);
  });

  it('writes a clear line about MONGODB_URI to the server log', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.MONGODB_URI;

    await request(app).get('/api/auth/me');

    assert.match(loggedText(consoleError), /MONGODB_URI/);
  });
});

describe('production without JWT_SECRET', () => {
  // The database itself is configured, so only the missing secret can fail.
  beforeEach(async () => {
    process.env.MONGODB_URI = await startTestDb();
  });

  it('answers register with a generic 500 and sets no login cookie', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, GENERIC);
    assert.equal(res.headers['set-cookie'], undefined);
  });

  it('answers login with a generic 500 and sets no login cookie', async () => {
    await registerAgent('ayesha@example.com');
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, GENERIC);
    assert.equal(res.headers['set-cookie'], undefined);
  });

  it('writes a clear line about JWT_SECRET to the server log', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    await request(app)
      .post('/api/auth/register')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.match(loggedText(consoleError), /JWT_SECRET/);
  });
});

describe('reasoningSettings(model)', () => {
  it('asks gpt-oss-120b for low reasoning effort', () => {
    assert.deepEqual(reasoningSettings('openai/gpt-oss-120b'), { reasoning_effort: 'low' });
  });

  it('asks the other gpt-oss models for low reasoning effort too', () => {
    assert.deepEqual(reasoningSettings('openai/gpt-oss-20b'), { reasoning_effort: 'low' });
  });

  it('adds nothing for a model that is not gpt-oss', () => {
    assert.deepEqual(reasoningSettings('llama-3.1-8b-instant'), {});
  });
});
