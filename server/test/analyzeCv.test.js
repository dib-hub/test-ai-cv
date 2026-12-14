import './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AiError } from '../lib/groq.js';
import { checkSuggestions, analyzeProfile, PLACEHOLDER } from '../lib/analyzeCv.js';
import { fakeAi, sentText } from './fakeAi.js';

// Fictional demo profile. Mentions Tailwind CSS only in a project's tech list, never Docker.
const PROFILE = {
  name: 'Ayesha Khan',
  contact: { email: 'ayesha@example.com', phone: '', linkedin: '', github: '' },
  education: [{ institution: 'Demo University', degree: 'BS' }],
  skills: ['React', 'JavaScript', 'HTML', 'CSS', 'Git'],
  experience: [
    {
      company: 'Demo Labs',
      title: 'Frontend Intern',
      bullets: ['Built a dashboard in React', 'Helped the team with testing'],
    },
  ],
  projects: [
    {
      name: 'StudyBuddy',
      description: 'A revision planner for students',
      tech: ['React', 'Tailwind CSS'],
    },
  ],
};

// A suggestion for the first bullet with the given rewrite.
const firstBullet = (rewrite) => ({
  path: 'experience.0.bullets.0',
  original: 'Built a dashboard in React',
  rewrite,
  reason: 'Stronger wording.',
});

describe('checkSuggestions — the hallucination guard', () => {
  it('keeps a suggestion that only rephrases existing content', () => {
    const [result] = checkSuggestions([firstBullet('Developed a React dashboard')], PROFILE);
    assert.equal(result.path, 'experience.0.bullets.0');
    assert.equal(result.rewrite, 'Developed a React dashboard');
    assert.equal(result.blocked, false);
    assert.equal(result.needsInput, false);
  });

  it('drops a suggestion whose path does not exist', () => {
    const result = checkSuggestions(
      [{ ...firstBullet('Developed a React dashboard'), path: 'experience.5.bullets.0' }],
      PROFILE,
    );
    assert.deepEqual(result, []);
  });

  it('drops a suggestion whose path points at a list instead of text', () => {
    const result = checkSuggestions(
      [{ ...firstBullet('Developed a React dashboard'), path: 'experience.0.bullets' }],
      PROFILE,
    );
    assert.deepEqual(result, []);
  });

  it('drops a suggestion whose original does not match the CV text', () => {
    const result = checkSuggestions(
      [{ ...firstBullet('Developed a React dashboard'), original: 'Built a website' }],
      PROFILE,
    );
    assert.deepEqual(result, []);
  });

  it('blocks a rewrite that adds Docker when the CV never mentions Docker', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built and deployed a React dashboard with Docker')],
      PROFILE,
    );
    assert.equal(result.blocked, true);
    assert.match(result.blockedReason, /Docker/);
  });

  it('allows a rewrite that mentions a skill found only in a project tech list', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built a React dashboard styled with Tailwind CSS')],
      PROFILE,
    );
    assert.equal(result.blocked, false);
    assert.equal(result.blockedReason, '');
  });

  it('ignores soft skills such as leadership', () => {
    const [result] = checkSuggestions(
      [firstBullet('Showed leadership and teamwork building a React dashboard')],
      PROFILE,
    );
    assert.equal(result.blocked, false);
  });

  it('marks a rewrite with a [number] placeholder as needing input', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built a React dashboard used by [number] customers')],
      PROFILE,
    );
    assert.equal(result.needsInput, true);
    assert.equal(result.blocked, false);
  });

  it('gives the kept suggestions the ids s1, s2, …', () => {
    const result = checkSuggestions(
      [
        firstBullet('Developed a React dashboard'),
        { path: 'nope.0', original: 'x', rewrite: 'y', reason: '' }, // dropped
        {
          path: 'projects.0.description',
          original: 'A revision planner for students',
          rewrite: 'A study planner that helps students organise revision',
          reason: 'Clearer.',
        },
      ],
      PROFILE,
    );
    assert.deepEqual(
      result.map((s) => s.id),
      ['s1', 's2'],
    );
  });
});

describe('checkSuggestions — lower-case skill names', () => {
  it('blocks a rewrite that invents skills written in lower case', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built a restful API with flask in golang')],
      PROFILE,
    );
    assert.equal(result.blocked, true);
    assert.match(result.blockedReason, /REST API/);
    assert.match(result.blockedReason, /Flask/);
    assert.match(result.blockedReason, /Go\b/);
  });
});

describe('checkSuggestions — invented numbers', () => {
  // A profile whose first bullet already has a number in it.
  const WITH_NUMBER = structuredClone(PROFILE);
  WITH_NUMBER.experience[0].bullets[1] = 'Cut page load time by 30% with lazy loading';

  const secondBullet = (rewrite) => ({
    path: 'experience.0.bullets.1',
    original: 'Cut page load time by 30% with lazy loading',
    rewrite,
    reason: 'Stronger wording.',
  });

  it('blocks a rewrite that adds a number the CV never gave', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built a React dashboard used by 500 customers')],
      PROFILE,
    );
    assert.equal(result.blocked, true);
    assert.match(result.blockedReason, /Adds numbers that aren't in your CV/);
  });

  it('allows a rewrite that keeps the numbers already in the original', () => {
    const [result] = checkSuggestions(
      [secondBullet('Reduced page load time by 30% using lazy loading')],
      WITH_NUMBER,
    );
    assert.equal(result.blocked, false);
    assert.equal(result.blockedReason, '');
  });

  it('does not block a "[number]%" placeholder but asks the user to fill it in', () => {
    const [result] = checkSuggestions(
      [firstBullet('Built a React dashboard that cut support tickets by [number]%')],
      PROFILE,
    );
    assert.equal(result.blocked, false);
    assert.equal(result.needsInput, true);
  });
});

describe('checkSuggestions — which parts of the CV may be rewritten', () => {
  // Every field filled in, so a dropped suggestion is dropped because of its path, not empty text.
  const FILLED = structuredClone(PROFILE);
  FILLED.contact.linkedin = 'linkedin.com/in/ayesha-demo';

  const disallowed = [
    { path: 'contact.linkedin', original: 'linkedin.com/in/ayesha-demo' },
    { path: 'name', original: 'Ayesha Khan' },
    { path: 'experience.0.title', original: 'Frontend Intern' },
    { path: 'education.0.degree', original: 'BS' },
    { path: 'skills.0', original: 'React' },
  ];

  for (const { path, original } of disallowed) {
    it(`drops a suggestion that targets ${path}`, () => {
      const result = checkSuggestions(
        [{ path, original, rewrite: `${original} (improved)`, reason: '' }],
        FILLED,
      );
      assert.deepEqual(result, []);
    });
  }

  it('keeps a suggestion that targets an experience bullet', () => {
    const result = checkSuggestions([firstBullet('Developed a React dashboard')], FILLED);
    assert.equal(result.length, 1);
  });

  it('keeps a suggestion that targets a project description', () => {
    const result = checkSuggestions(
      [
        {
          path: 'projects.0.description',
          original: 'A revision planner for students',
          rewrite: 'A study planner that helps students organise revision',
          reason: 'Clearer.',
        },
      ],
      FILLED,
    );
    assert.equal(result.length, 1);
  });
});

describe('PLACEHOLDER', () => {
  it('matches a [number] placeholder', () => {
    assert.notEqual('used by [number] customers'.search(PLACEHOLDER), -1);
  });

  it('does not match text without square brackets', () => {
    assert.equal('used by many customers'.search(PLACEHOLDER), -1);
  });
});

describe('analyzeProfile', () => {
  const ANSWER = {
    rating: 6,
    summary: 'Decent start.',
    flaws: ['No summary section.'],
    suggestions: [firstBullet('Built and deployed a React dashboard with Docker')],
  };

  it('asks the AI once and sends it the profile and the target keywords', async (t) => {
    const calls = fakeAi(t, ANSWER);
    await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    assert.equal(calls.callCount(), 1);
    const sent = sentText(calls.calls[0]);
    assert.ok(sent.includes('Built a dashboard in React'));
    assert.ok(sent.includes('TypeScript'), 'a missing frontend keyword is mentioned');
  });

  it('asks for a low temperature so answers are consistent', async (t) => {
    const calls = fakeAi(t, ANSWER);
    await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    assert.equal(calls.calls[0].arguments[0].temperature, 0.2);
  });

  it('combines code parts and the AI rating into the score', async (t) => {
    fakeAi(t, ANSWER);
    const result = await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    const { keywords, sections, quality } = result.breakdown;
    assert.equal(quality.rating, 6);
    assert.equal(quality.score, 60);
    assert.equal(result.score, Math.round(0.5 * keywords.score + 0.2 * sections.score + 0.3 * 60));
  });

  it('runs the AI suggestions through the hallucination guard', async (t) => {
    fakeAi(t, ANSWER);
    const result = await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    assert.equal(result.suggestions[0].blocked, true);
  });

  it('returns the code parts and the AI error message when the AI fails', async (t) => {
    fakeAi(t, () => {
      throw new AiError('AI is not configured on this server', 503);
    });
    const result = await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    assert.equal(result.aiError, 'AI is not configured on this server');
    assert.equal(result.breakdown.quality.rating, null);
    assert.equal(result.breakdown.sections.score, 100);
    assert.deepEqual(result.suggestions, []);
  });

  it('treats an AI answer without a rating as an AI failure, not a crash', async (t) => {
    fakeAi(t, { summary: 'no rating here' });
    const result = await analyzeProfile(PROFILE, { targetRole: 'frontend' });
    assert.equal(typeof result.aiError, 'string');
    assert.equal(result.breakdown.quality.score, null);
  });
});
