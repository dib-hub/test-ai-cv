// v5 AI cost limits: per-user AI rate limit, login brute-force limit and the saved-version cap.
// Counters live in MongoDB (RateLimit model), so tests can read and edit them directly.
// The real Groq API is never called: every AI call goes to fakeAi.
import { useTestDb } from './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CvVersion } from '../models/CvVersion.js';
import { RateLimit } from '../models/RateLimit.js';
import { registerAgent, PASSWORD } from './authHelpers.js';
import { ANALYSIS_ANSWER, fakeAi, fakeTailorAi } from './fakeAi.js';
import { AYESHA, JOB_DESCRIPTION, TAILORING_ANSWER, TARGET_ROLE } from './tailorFixtures.js';

useTestDb();

const AI_LIMIT = 20;
const AI_LIMIT_MESSAGE =
  "You've used the AI a lot in the last few minutes — please wait a bit and try again.";
const LOGIN_LIMIT = 10;
const LOGIN_LIMIT_MESSAGE = 'Too many login attempts. Please wait 15 minutes.';
const VERSION_CAP_MESSAGE = 'You have 20 saved versions — delete one to tailor a new CV.';
const TEN_MINUTES_MS = 10 * 60 * 1000;

// Dummy AI settings so the code thinks the AI is configured.
let savedEnv;
beforeEach(() => {
  savedEnv = { key: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL };
  process.env.GROQ_API_KEY = 'test-key-not-real';
  process.env.GROQ_MODEL = 'test-model';
});
afterEach(() => {
  restoreEnv('GROQ_API_KEY', savedEnv.key);
  restoreEnv('GROQ_MODEL', savedEnv.model);
});

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

// Registers a user with a saved profile and returns { agent, user }.
async function userWithProfile(email) {
  const { agent, user } = await registerAgent(email);
  const res = await agent.put('/api/profile').send(AYESHA);
  assert.equal(res.status, 200, `saving the profile failed: ${res.text}`);
  return { agent, user };
}

// One AI request: an ATS analysis of the saved profile.
function analyze(agent) {
  return agent.post('/api/cv/analyze').send({ targetRole: 'frontend' });
}

// Pretend the user already made `count` AI requests in the current window.
async function setAiCount(user, count, resetAt = new Date(Date.now() + TEN_MINUTES_MS)) {
  await RateLimit.findOneAndUpdate({ key: `ai:${user.id}` }, { count, resetAt }, { upsert: true });
}

async function aiCount(user) {
  const entry = await RateLimit.findOne({ key: `ai:${user.id}` });
  return entry?.count ?? 0;
}

// Saves `count` versions for the user straight into the database (fast, no AI).
async function insertVersions(user, count) {
  const versions = Array.from({ length: count }, (_, i) => ({
    userId: user.id,
    title: `Version ${i + 1}`,
    targetRole: TARGET_ROLE,
    jobDescription: JOB_DESCRIPTION,
    content: AYESHA,
    atsScore: 70,
    baseScore: 60,
  }));
  return CvVersion.insertMany(versions);
}

describe('AI rate limit (20 AI requests per user per 10 minutes)', () => {
  it('refuses the 21st AI request with 429, the friendly message and a Retry-After header', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent } = await userWithProfile('ayesha@example.com');

    for (let i = 1; i <= AI_LIMIT; i++) {
      const res = await analyze(agent);
      assert.equal(res.status, 200, `request ${i} should be allowed: ${res.text}`);
    }
    const res = await analyze(agent);

    assert.equal(res.status, 429);
    assert.deepEqual(res.body, { error: AI_LIMIT_MESSAGE });
    const retryAfter = Number(res.headers['retry-after']);
    assert.ok(retryAfter > 0 && retryAfter <= 600, `Retry-After was ${res.headers['retry-after']}`);
    assert.ok(ai.calls.length > 0);
  });

  it('does not call the AI for the refused request', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    await setAiCount(user, AI_LIMIT);

    const res = await analyze(agent);

    assert.equal(res.status, 429);
    assert.equal(ai.calls.length, 0);
  });

  it('applies to POST /api/cv/tailor too', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    await setAiCount(user, AI_LIMIT);

    const res = await agent
      .post('/api/cv/tailor')
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(res.status, 429);
    assert.equal(ai.calls.length, 0);
  });

  it('applies to POST /api/cv/parse too', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    await setAiCount(user, AI_LIMIT);
    const { textPdf, PDF_MIME } = await import('./fixtures.js');

    const res = await agent
      .post('/api/cv/parse')
      .attach('file', await textPdf(), { filename: 'cv.pdf', contentType: PDF_MIME });

    assert.equal(res.status, 429);
    assert.equal(ai.calls.length, 0);
  });

  it('leaves a different user unaffected', async (t) => {
    fakeAi(t, ANALYSIS_ANSWER);
    const { user: ayesha } = await userWithProfile('ayesha@example.com');
    const { agent: otherAgent } = await userWithProfile('bilal@example.com');
    await setAiCount(ayesha, AI_LIMIT + 5);

    const res = await analyze(otherAgent);

    assert.equal(res.status, 200, res.text);
  });

  it('does not count an upload with no file (it fails before the AI)', async (t) => {
    fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');

    const res = await agent.post('/api/cv/parse');

    assert.equal(res.status, 400);
    assert.equal(await aiCount(user), 0);
  });

  it('does not count an analysis with an invalid body (it fails before the AI)', async (t) => {
    fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');

    const res = await agent.post('/api/cv/analyze').send({ targetRole: 'astronaut' });

    assert.equal(res.status, 400);
    assert.equal(await aiCount(user), 0);
  });

  it('does not count renaming a version (PATCH with only a title)', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    const [version] = await insertVersions(user, 1);
    await setAiCount(user, AI_LIMIT);

    const res = await agent
      .patch(`/api/cv/versions/${version.id}`)
      .send({ title: 'For Demo Labs' });

    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.version.title, 'For Demo Labs');
    assert.equal(await aiCount(user), AI_LIMIT);
    assert.equal(ai.calls.length, 0);
  });

  it('refuses a PATCH that changes the content when the user is over the limit', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    const [version] = await insertVersions(user, 1);
    await setAiCount(user, AI_LIMIT);

    const res = await agent
      .patch(`/api/cv/versions/${version.id}`)
      .send({ content: { ...AYESHA, skills: [...AYESHA.skills, 'TypeScript'] } });

    assert.equal(res.status, 429);
    assert.deepEqual(res.body, { error: AI_LIMIT_MESSAGE });
    assert.equal(ai.calls.length, 0);
  });

  it('allows AI requests again once the window has ended', async (t) => {
    fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    // Over the limit, but the window ended a second ago (MongoDB's TTL cleanup may not have run yet).
    await setAiCount(user, AI_LIMIT + 5, new Date(Date.now() - 1000));

    const res = await analyze(agent);

    assert.equal(res.status, 200, res.text);
    assert.equal(await aiCount(user), 1);
  });
});

describe('login limit (10 failed attempts per email per 15 minutes)', () => {
  async function failLogins(agent, email, times) {
    for (let i = 1; i <= times; i++) {
      const res = await agent.post('/api/auth/login').send({ email, password: 'wrong-password-1' });
      assert.equal(res.status, 401, `wrong password ${i} should be a normal 401: ${res.text}`);
    }
  }

  it('refuses the 11th attempt with 429 even when the password is right', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await failLogins(agent, 'ayesha@example.com', LOGIN_LIMIT);

    const res = await agent
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 429);
    assert.deepEqual(res.body, { error: LOGIN_LIMIT_MESSAGE });
    assert.ok(Number(res.headers['retry-after']) > 0);
  });

  it('counts the email case-insensitively, so changing capitals does not get around it', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await failLogins(agent, 'ayesha@example.com', LOGIN_LIMIT);

    const res = await agent
      .post('/api/auth/login')
      .send({ email: 'AYESHA@Example.com', password: PASSWORD });

    assert.equal(res.status, 429);
  });

  it('leaves another email unaffected', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await registerAgent('bilal@example.com');
    await failLogins(agent, 'ayesha@example.com', LOGIN_LIMIT);

    const res = await agent
      .post('/api/auth/login')
      .send({ email: 'bilal@example.com', password: PASSWORD });

    assert.equal(res.status, 200, res.text);
  });

  it('allows logging in again once the window has ended', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await failLogins(agent, 'ayesha@example.com', LOGIN_LIMIT);
    await RateLimit.updateOne(
      { key: 'login:ayesha@example.com' },
      { resetAt: new Date(Date.now() - 1000) },
    );

    const res = await agent
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: PASSWORD });

    assert.equal(res.status, 200, res.text);
  });
});

describe('saved version cap (20 per user)', () => {
  it('refuses to tailor a 21st version with 400 and the message, without calling the AI', async (t) => {
    const ai = fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    await insertVersions(user, 20);

    const res = await agent
      .post('/api/cv/tailor')
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: VERSION_CAP_MESSAGE });
    assert.equal(ai.calls.length, 0);
    assert.equal(await CvVersion.countDocuments({ userId: user.id }), 20);
  });

  it("does not count another user's versions towards the cap", async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { user: ayesha } = await userWithProfile('ayesha@example.com');
    const { agent: otherAgent } = await userWithProfile('bilal@example.com');
    await insertVersions(ayesha, 20);

    const res = await otherAgent
      .post('/api/cv/tailor')
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(res.status, 201, res.text);
  });

  it('does not use up AI quota when the cap refuses the request (contract: only requests that call the AI count)', async (t) => {
    fakeAi(t, ANALYSIS_ANSWER);
    const { agent, user } = await userWithProfile('ayesha@example.com');
    await insertVersions(user, 20);

    await agent
      .post('/api/cv/tailor')
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(await aiCount(user), 0);
  });
});
