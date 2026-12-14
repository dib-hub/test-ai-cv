import { useTestDb } from './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { AiError } from '../lib/groq.js';
import { computeScore } from '../lib/ats.js';
import { CvVersion } from '../models/CvVersion.js';
import { Profile } from '../models/Profile.js';
import { registerAgent } from './authHelpers.js';
import { fakeAi, sentText } from './fakeAi.js';

useTestDb();

const ANALYZE_URL = '/api/cv/analyze';
const BUSY_MESSAGE = 'The AI is busy right now — please retry in a few seconds.';

// Dummy AI settings so the code thinks the AI is configured.
// The real Groq API is never called: every test fakes `ai.askJson`.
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

// Fictional demo profile: Ayesha, applying for a frontend internship. Never mentions Docker.
const AYESHA = {
  name: 'Ayesha Khan',
  contact: {
    email: 'ayesha@example.com',
    phone: '+92 300 0000000',
    location: 'Lahore',
    linkedin: 'linkedin.com/in/ayesha-demo',
    github: 'github.com/ayesha-demo',
    website: '',
  },
  education: [
    {
      institution: 'Demo University',
      degree: 'BS',
      field: 'Computer Science',
      startDate: '2022',
      endDate: 'Present',
      grade: '3.6 CGPA',
    },
  ],
  skills: ['React', 'JavaScript', 'HTML', 'CSS', 'Git'],
  experience: [
    {
      company: 'Demo Labs',
      title: 'Frontend Intern',
      location: 'Remote',
      startDate: 'Jun 2024',
      endDate: 'Aug 2024',
      bullets: ['Built a dashboard in React', 'Cut page load time by 30% with lazy loading'],
    },
  ],
  projects: [
    {
      name: 'StudyBuddy',
      description: 'A revision planner for students',
      tech: ['React', 'Tailwind CSS'],
      link: '',
    },
  ],
};

// A second fictional user with a completely different CV.
const BILAL = {
  name: 'Bilal Raza',
  contact: {
    email: 'bilal@example.com',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    website: '',
  },
  education: [],
  skills: ['Python', 'Django'],
  experience: [],
  projects: [],
};

// A well-formed AI answer for Ayesha's profile.
const AI_ANSWER = {
  rating: 7,
  summary: 'Clear and relevant, but light on results.',
  flaws: ['The summary section is missing.'],
  suggestions: [
    {
      path: 'experience.0.bullets.0',
      original: 'Built a dashboard in React',
      rewrite: 'Built a React dashboard used by [number] customers',
      reason: 'Shows impact.',
    },
  ],
};

// Registers a user, saves `profile` (if given) and returns the logged-in agent.
async function userWithProfile(email, profile) {
  const { agent } = await registerAgent(email);
  if (profile) {
    const res = await agent.put('/api/profile').send(profile);
    assert.equal(res.status, 200, `saving the profile failed: ${res.text}`);
  }
  return agent;
}

describe('POST /api/cv/analyze — who and what is allowed', () => {
  it('returns 401 when nobody is logged in, without asking the AI', async (t) => {
    const calls = fakeAi(t, AI_ANSWER);
    const res = await request(app).post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(res.status, 401);
    assert.equal(calls.callCount(), 0);
  });

  it('returns 400 for a target role that is not on the list', async (t) => {
    const calls = fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const res = await agent.post(ANALYZE_URL).send({ targetRole: 'astronaut' });
    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
    assert.equal(calls.callCount(), 0);
  });

  it('returns 400 when the target role is missing', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const res = await agent.post(ANALYZE_URL).send({});
    assert.equal(res.status, 400);
  });

  it('returns 400 for a job description longer than 15 000 characters', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const res = await agent
      .post(ANALYZE_URL)
      .send({ targetRole: 'frontend', jobDescription: 'a'.repeat(15001) });
    assert.equal(res.status, 400);
  });

  it('asks the user to save a profile first when they have none', async (t) => {
    const calls = fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', null);
    const res = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please save your profile first');
    assert.equal(calls.callCount(), 0);
  });

  it('asks the user to save a profile first when the saved profile is empty', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', {});
    const res = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please save your profile first');
  });
});

describe('POST /api/cv/analyze — the result', () => {
  it('returns the full analysis shape', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const res = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });

    assert.equal(res.status, 200);
    const body = res.body;
    assert.equal(typeof body.cvText, 'string');
    assert.ok(Array.isArray(body.flaws));
    assert.ok(Array.isArray(body.suggestions));
    assert.ok(Array.isArray(body.matches));
    assert.equal(body.breakdown.keywords.weight, 50);
    assert.equal(body.breakdown.sections.weight, 20);
    assert.equal(body.breakdown.quality.weight, 30);
    assert.equal('aiError' in body, false);
  });

  it('returns an integer score between 0 and 100', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.ok(Number.isInteger(body.score));
    assert.ok(body.score >= 0 && body.score <= 100);
  });

  it('computes the score in code from the three parts', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    const { keywords, sections, quality } = body.breakdown;
    const expected = Math.round(0.5 * keywords.score + 0.2 * sections.score + 0.3 * quality.score);
    assert.equal(body.score, expected);
    assert.equal(
      body.score,
      computeScore({ keywords: keywords.score, sections: sections.score, rating: quality.rating }),
    );
  });

  it('takes the quality rating from the AI and scales it to 0–100', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(body.breakdown.quality.rating, 7);
    assert.equal(body.breakdown.quality.score, 70);
    assert.equal(body.breakdown.quality.summary, AI_ANSWER.summary);
  });

  it('counts all five sections for a complete profile', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(body.breakdown.sections.score, 100);
    assert.deepEqual(body.breakdown.sections.missing, []);
  });

  it('returns match offsets that point at the keyword inside cvText', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });

    assert.ok(body.matches.length > 0);
    const found = new Set(body.breakdown.keywords.found);
    for (const { keyword, start, end } of body.matches) {
      assert.ok(found.has(keyword), `${keyword} is a found keyword`);
      assert.ok(start >= 0 && end > start && end <= body.cvText.length);
      const slice = body.cvText.slice(start, end).toLowerCase();
      assert.ok(slice.length > 0, `match for ${keyword} is not empty`);
    }
    const react = body.matches.find((m) => m.keyword === 'React');
    assert.equal(body.cvText.slice(react.start, react.end), 'React');
  });

  it('reports missingKeywords exactly as the keyword breakdown does', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.deepEqual(body.missingKeywords, body.breakdown.keywords.missing);
  });

  it('finds React and misses Docker for a frontend CV checked against devops', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'devops' });
    assert.ok(body.breakdown.keywords.missing.includes('Docker'));
    assert.ok(!body.breakdown.keywords.found.includes('Docker'));
  });

  it('uses the job description keywords when it names at least 3 skills', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const jobDescription = 'We need someone with React, TypeScript and GraphQL experience.';
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend', jobDescription });

    const { keywords } = body.breakdown;
    assert.equal(keywords.source, 'jobDescription');
    assert.deepEqual([...keywords.found, ...keywords.missing].sort(), [
      'GraphQL',
      'React',
      'TypeScript',
    ]);
    assert.deepEqual(keywords.found, ['React']);
    assert.equal(keywords.score, 33);
  });

  it('falls back to the role keywords when the job description names fewer than 3 skills', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent
      .post(ANALYZE_URL)
      .send({ targetRole: 'frontend', jobDescription: 'Friendly team, React and Figma.' });
    assert.equal(body.breakdown.keywords.source, 'role');
  });

  it('includes AI flaws as medium severity alongside the code flaws', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    const aiFlaw = body.flaws.find((f) => f.message === AI_ANSWER.flaws[0]);
    assert.ok(aiFlaw, 'the AI flaw is listed');
    assert.equal(aiFlaw.severity, 'medium');
    for (const flaw of body.flaws) {
      assert.ok(['high', 'medium', 'low'].includes(flaw.severity));
      assert.equal(typeof flaw.id, 'string');
    }
  });

  it('marks a suggestion with a [number] placeholder as needing input', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(body.suggestions.length, 1);
    assert.equal(body.suggestions[0].needsInput, true);
    assert.equal(body.suggestions[0].blocked, false);
    assert.equal(body.suggestions[0].id, 's1');
  });
});

describe('POST /api/cv/analyze — when the AI fails or misbehaves', () => {
  it('still returns 200 with a busy message when the AI is rate limited', async (t) => {
    fakeAi(t, () => {
      throw new AiError(BUSY_MESSAGE, 429);
    });
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const res = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(res.status, 200);
    assert.equal(res.body.aiError, BUSY_MESSAGE);
  });

  it('leaves the quality part empty when the AI failed', async (t) => {
    fakeAi(t, () => {
      throw new AiError(BUSY_MESSAGE, 429);
    });
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(body.breakdown.quality.rating, null);
    assert.equal(body.breakdown.quality.score, null);
    assert.deepEqual(body.suggestions, []);
  });

  it('scales the score from the code parts when the AI failed', async (t) => {
    fakeAi(t, () => {
      throw new AiError(BUSY_MESSAGE, 429);
    });
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    const { keywords, sections } = body.breakdown;
    const expected = Math.round((0.5 * keywords.score + 0.2 * sections.score) / 0.7);
    assert.equal(body.score, expected);
  });

  it('blocks an AI suggestion that invents a skill the CV never mentions', async (t) => {
    fakeAi(t, {
      ...AI_ANSWER,
      suggestions: [
        {
          path: 'experience.0.bullets.0',
          original: 'Built a dashboard in React',
          rewrite: 'Built and deployed a React dashboard with Docker',
          reason: 'Sounds more senior.',
        },
      ],
    });
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(body.suggestions.length, 1);
    assert.equal(body.suggestions[0].blocked, true);
    assert.match(body.suggestions[0].blockedReason, /Docker/);
  });
});

describe('POST /api/cv/analyze — suggestions only touch bullets and project descriptions', () => {
  it('never returns an AI suggestion that targets contact.email', async (t) => {
    fakeAi(t, {
      ...AI_ANSWER,
      suggestions: [
        {
          path: 'contact.email',
          original: 'ayesha@example.com',
          rewrite: 'ayesha.khan@example.com',
          reason: 'More professional.',
        },
        ...AI_ANSWER.suggestions,
      ],
    });
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const { body } = await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.deepEqual(
      body.suggestions.map((s) => s.path),
      ['experience.0.bullets.0'],
    );
  });
});

describe('POST /api/cv/analyze — privacy and side effects', () => {
  it("analyses only the logged-in user's own profile", async (t) => {
    const calls = fakeAi(t, { ...AI_ANSWER, suggestions: [] });
    await userWithProfile('ayesha@example.com', AYESHA);
    const bilal = await userWithProfile('bilal@example.com', BILAL);

    const { body } = await bilal.post(ANALYZE_URL).send({ targetRole: 'backend' });
    assert.ok(body.cvText.includes('Bilal Raza'));
    assert.ok(!body.cvText.includes('Ayesha'));
    assert.ok(!sentText(calls.calls[0]).includes('Ayesha'));
    assert.equal(body.breakdown.sections.score, 40); // contact + skills only
  });

  it('does not create any CV versions', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const before = await CvVersion.countDocuments();
    await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    assert.equal(await CvVersion.countDocuments(), before);
  });

  it('does not change the saved profile', async (t) => {
    fakeAi(t, AI_ANSWER);
    const agent = await userWithProfile('ayesha@example.com', AYESHA);
    const before = (await Profile.findOne()).toJSON();
    await agent.post(ANALYZE_URL).send({ targetRole: 'frontend' });
    const after = (await Profile.findOne()).toJSON();
    assert.deepEqual(after, before);
  });
});
