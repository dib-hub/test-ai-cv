// HTTP tests for tailored CV versions (v4): POST /api/cv/tailor and the /api/cv/versions routes.
// The real Groq API is never called: every test fakes `ai.askJson` with fakeTailorAi.
import { useTestDb } from './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { AiError } from '../lib/groq.js';
import { computeScore } from '../lib/ats.js';
import { CvVersion } from '../models/CvVersion.js';
import { registerAgent } from './authHelpers.js';
import { ANALYSIS_ANSWER, fakeTailorAi, isAnalysisCall } from './fakeAi.js';
import {
  AYESHA,
  JOB_DESCRIPTION,
  ONLY_IN_TAILORED_CV,
  TAILORING_ANSWER,
  TARGET_ROLE,
} from './tailorFixtures.js';

useTestDb();

const TAILOR_URL = '/api/cv/tailor';
const BUSY_MESSAGE = 'The AI is busy right now — please retry in a few seconds.';
const PROFILE_KEYS = ['contact', 'education', 'experience', 'name', 'projects', 'skills'];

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

// Registers a user, saves `profile` (if given) and returns { agent, user }.
async function userWithProfile(email, profile = AYESHA) {
  const { agent, user } = await registerAgent(email);
  if (profile) {
    const res = await agent.put('/api/profile').send(profile);
    assert.equal(res.status, 200, `saving the profile failed: ${res.text}`);
  }
  return { agent, user };
}

// Tailors Ayesha's CV and returns the new version (fails the test if that didn't work).
async function tailor(agent, body = {}) {
  const res = await agent
    .post(TAILOR_URL)
    .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION, ...body });
  assert.equal(res.status, 201, `tailoring failed: ${res.text}`);
  return res.body.version;
}

// The CV fields of a profile response (no id or timestamps).
function cvFieldsOf(profile) {
  const { name, contact, education, skills, experience, projects } = profile;
  return { name, contact, education, skills, experience, projects };
}

const busy = () => {
  throw new AiError(BUSY_MESSAGE, 429);
};

// A fake AI whose scoring can be told to fail for one CV, both, or neither.
// The two scoring calls run in parallel, so we decide by WHICH CV is in the prompt
// (only the tailored CV contains ONLY_IN_TAILORED_CV), never by call order.
// Change `scoring.failFor` during a test: 'none', 'original', 'tailored' or 'both'.
function fakeScoringThatCanFail(t) {
  const scoring = { failFor: 'none' };
  fakeTailorAi(t, {
    tailoring: TAILORING_ANSWER,
    analysis: (args) => {
      const cv = args.user.includes(ONLY_IN_TAILORED_CV) ? 'tailored' : 'original';
      if (scoring.failFor === 'both' || scoring.failFor === cv) busy();
      return structuredClone(ANALYSIS_ANSWER);
    },
  });
  return scoring;
}

// The score the code alone gives (no AI rating) for the keyword and section parts of a breakdown.
function codeOnlyScore(breakdown) {
  return computeScore({
    keywords: breakdown.keywords.score,
    sections: breakdown.sections.score,
    rating: null,
  });
}

describe('POST /api/cv/tailor — who and what is allowed', () => {
  it('returns 401 when nobody is logged in, without asking the AI', async (t) => {
    const calls = fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const res = await request(app)
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });
    assert.equal(res.status, 401);
    assert.equal(calls.callCount(), 0);
  });

  it('asks the user to save a profile first when the saved profile is empty', async (t) => {
    const calls = fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com', {});
    const res = await agent
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please save your profile first');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a job description shorter than 50 characters and says so', async (t) => {
    const calls = fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const res = await agent
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: 'React intern wanted.' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /50 characters/);
    assert.equal(calls.callCount(), 0);
  });
});

describe('POST /api/cv/tailor — the new version', () => {
  it('returns 201 with the full version', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const res = await agent
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(res.status, 201);
    const { version } = res.body;
    assert.equal(typeof version.id, 'string');
    assert.equal(version.targetRole, TARGET_ROLE);
    assert.equal(version.jobDescription, JOB_DESCRIPTION);
    assert.ok(Number.isInteger(version.atsScore), 'atsScore is an integer');
    assert.ok(Number.isInteger(version.baseScore), 'baseScore is an integer');
    assert.equal(typeof version.breakdown, 'object');
    assert.equal(typeof version.createdAt, 'string');
  });

  it('lists the skills the AI added (TypeScript and Jest) but not ones Ayesha already had', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);
    assert.deepEqual(version.addedSkills, ['Jest', 'TypeScript']);
  });

  it('stores content in the full profile shape, with the real name and employers', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    assert.deepEqual(Object.keys(version.content).sort(), PROFILE_KEYS);
    assert.equal(version.content.name, AYESHA.name);
    assert.deepEqual(version.content.contact, AYESHA.contact);
    assert.equal(version.content.experience[0].company, 'Demo Labs');
    assert.equal(version.content.experience[0].title, 'Frontend Intern');
    assert.ok(version.content.skills.includes('TypeScript'));
  });

  it('gives the version a default title that contains the target role', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);
    assert.ok(version.title.includes(TARGET_ROLE), `title was "${version.title}"`);
  });

  it('uses the title the user typed when there is one', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent, { title: 'Demo Corp application' });
    assert.equal(version.title, 'Demo Corp application');
  });

  it('scores the tailored CV higher than the original for this job', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);
    assert.ok(
      version.atsScore > version.baseScore,
      `expected ${version.atsScore} > ${version.baseScore}`,
    );
  });

  it('saves the version under the id of the user who asked for it', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent, user } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const saved = await CvVersion.findById(version.id);
    assert.ok(saved, 'the version is in the database');
    assert.equal(saved.userId.toString(), user.id);
  });

  it('asks the AI to tailor exactly once and to score twice (original and tailored)', async (t) => {
    const calls = fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    await tailor(agent);

    const args = calls.calls.map((call) => call.arguments[0]);
    assert.equal(args.filter((a) => !isAnalysisCall(a)).length, 1);
    assert.equal(args.filter((a) => isAnalysisCall(a)).length, 2);
  });
});

describe('POST /api/cv/tailor — when the AI fails', () => {
  it('returns 429 with the busy message when tailoring is rate limited', async (t) => {
    fakeTailorAi(t, { tailoring: busy });
    const { agent } = await userWithProfile('ayesha@example.com');
    const res = await agent
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });
    assert.equal(res.status, 429);
    assert.equal(res.body.error, BUSY_MESSAGE);
  });

  it('saves no version when tailoring fails', async (t) => {
    fakeTailorAi(t, { tailoring: busy });
    const { agent } = await userWithProfile('ayesha@example.com');
    await agent.post(TAILOR_URL).send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });
    assert.equal(await CvVersion.countDocuments(), 0);
  });
});

describe('POST /api/cv/tailor — when only the scoring AI fails', () => {
  it('still saves the version with code-only scores and a note when both scoring calls fail', async (t) => {
    const scoring = fakeScoringThatCanFail(t);
    scoring.failFor = 'both';
    const { agent } = await userWithProfile('ayesha@example.com');
    const res = await agent
      .post(TAILOR_URL)
      .send({ targetRole: TARGET_ROLE, jobDescription: JOB_DESCRIPTION });

    assert.equal(res.status, 201);
    const { version } = res.body;
    assert.equal(version.atsScore, codeOnlyScore(version.breakdown));
    assert.equal(version.breakdown.quality.score, null);
    assert.ok(Number.isInteger(version.baseScore));
    assert.equal(typeof version.scoreNote, 'string');
    assert.ok(version.scoreNote.length > 0, 'scoreNote explains why the AI rating is missing');
    assert.equal(await CvVersion.countDocuments(), 1);
  });

  for (const failFor of ['original', 'tailored']) {
    it(`makes BOTH scores code-only when only the ${failFor} CV's scoring fails`, async (t) => {
      const scoring = fakeScoringThatCanFail(t);
      const { agent } = await userWithProfile('ayesha@example.com');

      // Reference: what the code alone scores for both CVs (every AI rating fails).
      scoring.failFor = 'both';
      const codeOnly = await tailor(agent);

      scoring.failFor = failFor;
      const version = await tailor(agent);

      // Mixing one AI-rated score with one code-only score would make the comparison unfair.
      assert.equal(version.atsScore, codeOnly.atsScore);
      assert.equal(version.baseScore, codeOnly.baseScore);
      assert.equal(version.atsScore, codeOnlyScore(version.breakdown));
      assert.equal(version.breakdown.quality.score, null);
      assert.ok(version.scoreNote.length > 0, 'scoreNote explains why the AI rating is missing');
    });
  }

  it('leaves scoreNote empty when both scoring calls succeed', async (t) => {
    fakeScoringThatCanFail(t);
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);
    assert.equal(version.scoreNote, '');
    assert.notEqual(version.breakdown.quality.score, null);
  });
});

describe('GET /api/cv/versions', () => {
  it('includes baseScore next to atsScore in the list', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const res = await agent.get('/api/cv/versions');
    assert.equal(res.status, 200);
    assert.equal(res.body.versions.length, 1);
    const item = res.body.versions[0];
    assert.equal(item.id, version.id);
    assert.equal(item.atsScore, version.atsScore);
    assert.equal(item.baseScore, version.baseScore);
  });
});

describe("Another user can't touch Ayesha's version", () => {
  // Ayesha tailors a version; Bilal (another account) tries to reach it.
  async function ayeshaAndBilal(t) {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const ayesha = await userWithProfile('ayesha@example.com');
    const version = await tailor(ayesha.agent);
    const bilal = await userWithProfile('bilal@example.com');
    return { ayesha: ayesha.agent, bilal: bilal.agent, version };
  }

  it("returns 404 when Bilal reads Ayesha's version", async (t) => {
    const { bilal, version } = await ayeshaAndBilal(t);
    const res = await bilal.get(`/api/cv/versions/${version.id}`);
    assert.equal(res.status, 404);
  });

  it("returns 404 when Bilal edits Ayesha's version, and leaves it unchanged", async (t) => {
    const { ayesha, bilal, version } = await ayeshaAndBilal(t);
    const res = await bilal
      .patch(`/api/cv/versions/${version.id}`)
      .send({ title: 'Hacked', content: { ...AYESHA, name: 'Bilal Raza' } });
    assert.equal(res.status, 404);

    const after = await ayesha.get(`/api/cv/versions/${version.id}`);
    assert.equal(after.body.version.title, version.title);
    assert.deepEqual(after.body.version.content, version.content);
  });

  it("returns 404 when Bilal deletes Ayesha's version, and it still exists", async (t) => {
    const { ayesha, bilal, version } = await ayeshaAndBilal(t);
    const res = await bilal.delete(`/api/cv/versions/${version.id}`);
    assert.equal(res.status, 404);

    const after = await ayesha.get(`/api/cv/versions/${version.id}`);
    assert.equal(after.status, 200);
  });
});

describe('PATCH /api/cv/versions/:id', () => {
  it('changes only the title when only a title is sent', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const res = await agent.patch(`/api/cv/versions/${version.id}`).send({ title: 'Renamed' });
    assert.equal(res.status, 200);
    assert.equal(res.body.version.title, 'Renamed');
    assert.equal(res.body.version.atsScore, version.atsScore);
    assert.equal(res.body.version.baseScore, version.baseScore);
    assert.deepEqual(res.body.version.content, version.content);
  });

  it('re-scores the version and updates addedSkills when an added skill is removed', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    // Jest is only in the skills list, so removing it there removes it from the CV.
    const content = {
      ...version.content,
      skills: version.content.skills.filter((skill) => skill !== 'Jest'),
    };
    const res = await agent.patch(`/api/cv/versions/${version.id}`).send({ content });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.version.addedSkills, ['TypeScript']);
    assert.ok(res.body.version.breakdown.keywords.missing.includes('Jest'));
    assert.ok(
      res.body.version.atsScore < version.atsScore,
      `expected ${res.body.version.atsScore} < ${version.atsScore}`,
    );
  });

  it('sets a scoreNote when re-scoring falls back to code only', async (t) => {
    const scoring = fakeScoringThatCanFail(t);
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);
    assert.equal(version.scoreNote, '');

    scoring.failFor = 'both';
    const content = { ...version.content, skills: ['React', 'TypeScript'] };
    const res = await agent.patch(`/api/cv/versions/${version.id}`).send({ content });

    assert.equal(res.status, 200);
    assert.equal(res.body.version.breakdown.quality.score, null);
    assert.equal(res.body.version.atsScore, codeOnlyScore(res.body.version.breakdown));
    assert.ok(
      res.body.version.scoreNote.length > 0,
      'scoreNote explains why the AI rating is missing',
    );
  });

  it('keeps baseScore when the content changes', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const content = { ...version.content, skills: ['React'] };
    const res = await agent.patch(`/api/cv/versions/${version.id}`).send({ content });
    assert.equal(res.status, 200);
    assert.equal(res.body.version.baseScore, version.baseScore);
  });

  it('rejects content with 101 skills and names the field', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const skills = Array.from({ length: 101 }, (_, i) => `Skill ${i + 1}`);
    const res = await agent
      .patch(`/api/cv/versions/${version.id}`)
      .send({ content: { ...version.content, skills } });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /Skills/);

    const after = await agent.get(`/api/cv/versions/${version.id}`);
    assert.deepEqual(after.body.version.content.skills, version.content.skills);
  });
});

describe('DELETE /api/cv/versions/:id', () => {
  it('deletes a tailored version for its owner', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const res = await agent.delete(`/api/cv/versions/${version.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
    assert.equal(await CvVersion.countDocuments(), 0);
  });
});

describe("The user's profile is never changed", () => {
  it('stays the same after tailoring', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    await tailor(agent);

    const res = await agent.get('/api/profile');
    assert.deepEqual(cvFieldsOf(res.body.profile), AYESHA);
  });

  it('stays the same after editing a version', async (t) => {
    fakeTailorAi(t, { tailoring: TAILORING_ANSWER });
    const { agent } = await userWithProfile('ayesha@example.com');
    const version = await tailor(agent);

    const content = { ...version.content, name: 'Ayesha K.', skills: ['React', 'Vue'] };
    const patch = await agent.patch(`/api/cv/versions/${version.id}`).send({ content });
    assert.equal(patch.status, 200);

    const res = await agent.get('/api/profile');
    assert.deepEqual(cvFieldsOf(res.body.profile), AYESHA);
  });
});
