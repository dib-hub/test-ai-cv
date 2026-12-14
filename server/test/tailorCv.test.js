// Unit tests for server/lib/tailorCv.js (and roleKeyFor from scoreForJob.js): pure functions, no database, no AI.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTailoredCv } from '../lib/tailorCv.js';
import { roleKeyFor } from '../lib/scoreForJob.js';
import { profileSchema } from '../lib/profileSchema.js';
import { AYESHA, TAILORING_ANSWER } from './tailorFixtures.js';

// A fresh copy each time, so one test can't change the data another test uses.
const profile = () => structuredClone(AYESHA);
const answer = (changes = {}) => ({ ...structuredClone(TAILORING_ANSWER), ...changes });

describe('buildTailoredCv — facts always come from the profile', () => {
  it('copies the name, contact details and education unchanged', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.equal(content.name, AYESHA.name);
    assert.deepEqual(content.contact, AYESHA.contact);
    assert.deepEqual(content.education, AYESHA.education);
  });

  it('keeps every employer, location and date even when the AI answer tries to change them', () => {
    const sneaky = answer({
      name: 'Someone Else',
      contact: { email: 'attacker@example.com' },
      education: [{ institution: 'Fake University' }],
      experience: [
        {
          index: 0,
          title: 'Frontend Intern',
          bullets: ['Built a dashboard in React'],
          company: 'Big Famous Company',
          location: 'London',
          startDate: '2015',
          endDate: '2025',
        },
      ],
    });
    const { content } = buildTailoredCv(profile(), sneaky);

    assert.equal(content.name, AYESHA.name);
    assert.deepEqual(content.contact, AYESHA.contact);
    assert.deepEqual(content.education, AYESHA.education);
    const job = content.experience[0];
    assert.equal(job.company, 'Demo Labs');
    assert.equal(job.location, 'Remote');
    assert.equal(job.startDate, 'Jun 2024');
    assert.equal(job.endDate, 'Aug 2024');
  });

  it('keeps the same number of jobs, in the same order', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.deepEqual(
      content.experience.map((job) => job.company),
      ['Demo Labs', 'Campus Library'],
    );
  });

  it('does not change the profile object it was given', () => {
    const original = profile();
    buildTailoredCv(original, answer());
    assert.deepEqual(original, AYESHA);
  });
});

describe('buildTailoredCv — applying the AI changes', () => {
  it('applies the new job title and bullets to the job with that index', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.equal(content.experience[0].title, 'Frontend Intern');
    assert.deepEqual(content.experience[0].bullets, TAILORING_ANSWER.experience[0].bullets);
  });

  it('ignores an AI entry whose index points at no job', () => {
    const withUnknown = answer({
      experience: [
        ...TAILORING_ANSWER.experience,
        { index: 7, title: 'Chief Technology Officer', bullets: ['Ran everything'] },
      ],
    });
    const { content } = buildTailoredCv(profile(), withUnknown);
    assert.equal(content.experience.length, 2);
    assert.ok(!JSON.stringify(content).includes('Chief Technology Officer'));
  });

  it('keeps the original title and bullets of a job the AI did not mention', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.deepEqual(content.experience[1], AYESHA.experience[1]);
  });

  it('keeps at most 8 bullets per job', () => {
    const bullets = Array.from({ length: 12 }, (_, i) => `Shipped React feature number ${i + 1}`);
    const { content } = buildTailoredCv(
      profile(),
      answer({ experience: [{ index: 0, title: 'Frontend Intern', bullets }] }),
    );
    assert.equal(content.experience[0].bullets.length, 8);
    assert.deepEqual(content.experience[0].bullets, bullets.slice(0, 8));
  });

  it('applies the new project description by index and keeps the project name', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.equal(content.projects[0].name, 'StudyBuddy');
    assert.equal(content.projects[0].description, TAILORING_ANSWER.projects[0].description);
  });

  it('trims a 600-character bullet and a 70-character skill to the profile limits', () => {
    const longBullet = 'Built '.padEnd(600, 'x');
    const longSkill = 'S'.repeat(70);
    const { content } = buildTailoredCv(
      profile(),
      answer({
        skills: ['React', longSkill],
        experience: [{ index: 0, title: 'Frontend Intern', bullets: [longBullet] }],
      }),
    );

    assert.equal(content.experience[0].bullets[0].length, 500); // profileSchema: bullet max 500
    assert.ok(content.skills.every((skill) => skill.length <= 60)); // profileSchema: skill max 60
    assert.ok(content.skills.includes('S'.repeat(60)), 'the long skill is cut, not dropped');
    assert.ok(profileSchema.safeParse(content).success);
  });

  it('returns content that passes the profile schema', () => {
    const { content } = buildTailoredCv(profile(), answer());
    const result = profileSchema.safeParse(content);
    assert.ok(result.success, result.error?.issues?.[0]?.message);
  });
});

describe('buildTailoredCv — the skills list', () => {
  it('removes duplicate skills, ignoring upper and lower case', () => {
    const { content } = buildTailoredCv(
      profile(),
      answer({ skills: ['React', 'react', 'TypeScript', 'TYPESCRIPT', 'javascript'] }),
    );
    const lower = content.skills.map((skill) => skill.toLowerCase());
    assert.equal(new Set(lower).size, lower.length);
    // "javascript" from the AI already covers the original "JavaScript".
    assert.equal(lower.filter((skill) => skill === 'javascript').length, 1);
  });

  it('puts the AI skills first and appends the original skills the AI dropped', () => {
    const { content } = buildTailoredCv(profile(), answer());
    assert.deepEqual(content.skills, [
      'React',
      'TypeScript',
      'Jest',
      'CSS',
      'Git',
      'Teamwork',
      'JavaScript',
      'HTML',
    ]);
  });
});

describe('buildTailoredCv — addedSkills', () => {
  it('lists the technical skills the AI added, sorted (TypeScript and Jest)', () => {
    const { addedSkills } = buildTailoredCv(profile(), answer());
    assert.deepEqual(addedSkills, ['Jest', 'TypeScript']);
  });

  it('does not list a skill that was already in the profile (React)', () => {
    const { addedSkills } = buildTailoredCv(profile(), answer());
    assert.ok(!addedSkills.includes('React'));
  });

  it('does not list soft skills such as Teamwork', () => {
    const { addedSkills } = buildTailoredCv(profile(), answer());
    assert.ok(!addedSkills.some((skill) => skill.toLowerCase() === 'teamwork'));
  });

  it('finds a skill the AI only wove into a bullet', () => {
    const { addedSkills } = buildTailoredCv(
      profile(),
      answer({
        skills: AYESHA.skills,
        experience: [{ index: 0, title: 'Frontend Intern', bullets: ['Wrote tests with Jest'] }],
      }),
    );
    assert.deepEqual(addedSkills, ['Jest']);
  });

  it('is empty when the AI added nothing new', () => {
    const { addedSkills } = buildTailoredCv(
      profile(),
      answer({ skills: AYESHA.skills, experience: [], projects: [] }),
    );
    assert.deepEqual(addedSkills, []);
  });
});

describe('roleKeyFor', () => {
  it('maps "Frontend Intern" to frontend', () => {
    assert.equal(roleKeyFor('Frontend Intern'), 'frontend');
  });

  it('maps "Android Developer" to mobile', () => {
    assert.equal(roleKeyFor('Android Developer'), 'mobile');
  });

  it('maps "Data Analyst" to data', () => {
    assert.equal(roleKeyFor('Data Analyst'), 'data');
  });

  it('falls back to fullstack for a general "Software Engineer"', () => {
    assert.equal(roleKeyFor('Software Engineer'), 'fullstack');
  });
});
