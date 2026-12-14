import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEIGHTS,
  sectionCompleteness,
  keywordCoverage,
  computeScore,
  codeFlaws,
  isEmptyProfile,
  qualityScore,
} from '../lib/ats.js';

// A profile with all five sections filled in.
const FULL_PROFILE = {
  name: 'Ayesha Khan',
  contact: { email: 'ayesha@example.com', phone: '', linkedin: 'linkedin.com/in/ayesha-demo' },
  education: [{ institution: 'Demo University', degree: 'BS' }],
  skills: ['React', 'JavaScript', 'HTML', 'CSS', 'Git'],
  experience: [{ company: 'Demo Labs', bullets: ['Cut load time by 30%'] }],
  projects: [{ name: 'StudyBuddy', description: 'Revision planner', tech: ['React'] }],
};

// The same profile without one section.
function without(section) {
  const profile = structuredClone(FULL_PROFILE);
  if (section === 'contact') profile.contact = { email: '', phone: '' };
  else profile[section] = [];
  return profile;
}

describe('the score weights', () => {
  it('are 50% keywords, 20% sections and 30% AI quality', () => {
    assert.deepEqual(WEIGHTS, { keywords: 50, sections: 20, quality: 30 });
  });
});

describe('sectionCompleteness', () => {
  it('gives 100 when all five sections are filled in', () => {
    const result = sectionCompleteness(FULL_PROFILE);
    assert.equal(result.score, 100);
    assert.deepEqual(result.missing, []);
    assert.deepEqual([...result.present].sort(), [
      'contact',
      'education',
      'experience',
      'projects',
      'skills',
    ]);
  });

  for (const section of ['contact', 'skills', 'education', 'experience', 'projects']) {
    it(`takes 20 points off when ${section} is missing`, () => {
      const result = sectionCompleteness(without(section));
      assert.equal(result.score, 80);
      assert.deepEqual(result.missing, [section]);
      assert.ok(!result.present.includes(section));
    });
  }

  it('counts contact as present with only a phone number', () => {
    const profile = { ...FULL_PROFILE, contact: { email: '', phone: '+92 300 0000000' } };
    assert.ok(sectionCompleteness(profile).present.includes('contact'));
  });

  it('counts contact as present with only an email address', () => {
    const profile = { ...FULL_PROFILE, contact: { email: 'a@example.com', phone: '' } };
    assert.ok(sectionCompleteness(profile).present.includes('contact'));
  });

  it('does not count contact when there is only a LinkedIn link', () => {
    const profile = { ...FULL_PROFILE, contact: { linkedin: 'linkedin.com/in/x' } };
    assert.ok(sectionCompleteness(profile).missing.includes('contact'));
  });

  it('gives 0 for an empty profile', () => {
    assert.equal(sectionCompleteness({}).score, 0);
  });
});

describe('keywordCoverage', () => {
  const CV = 'Built dashboards with React and JavaScript. Styled with CSS.';

  it('scores the share of keywords found, rounded', () => {
    const result = keywordCoverage(CV, ['React', 'JavaScript', 'TypeScript']);
    assert.equal(result.score, 67);
  });

  it('lists the keywords found and the keywords missing', () => {
    const result = keywordCoverage(CV, ['React', 'TypeScript', 'CSS', 'Docker']);
    assert.deepEqual(result.found, ['React', 'CSS']);
    assert.deepEqual(result.missing, ['TypeScript', 'Docker']);
    assert.equal(result.score, 50);
  });

  it('gives 100 when there are no keywords to look for', () => {
    const result = keywordCoverage(CV, []);
    assert.equal(result.score, 100);
    assert.deepEqual(result.missing, []);
  });

  it('gives 0 when none of the keywords are in the CV', () => {
    assert.equal(keywordCoverage(CV, ['Docker', 'Kubernetes']).score, 0);
  });

  it('finds a keyword written as an alias', () => {
    const result = keywordCoverage('APIs in NodeJS', ['Node.js']);
    assert.deepEqual(result.found, ['Node.js']);
  });

  it('returns match offsets that point at each found keyword', () => {
    const result = keywordCoverage(CV, ['React', 'CSS']);
    assert.deepEqual(
      result.matches.map((m) => [m.keyword, CV.slice(m.start, m.end)]),
      [
        ['React', 'React'],
        ['CSS', 'CSS'],
      ],
    );
  });
});

describe('computeScore', () => {
  it('combines the three parts as 0.5·keywords + 0.2·sections + 0.3·quality', () => {
    // 0.5·50 + 0.2·80 + 0.3·70 = 25 + 16 + 21 = 62
    assert.equal(computeScore({ keywords: 50, sections: 80, rating: 7 }), 62);
  });

  it('gives 100 for a perfect CV', () => {
    assert.equal(computeScore({ keywords: 100, sections: 100, rating: 10 }), 100);
  });

  it('gives 0 when every part is 0', () => {
    assert.equal(computeScore({ keywords: 0, sections: 0, rating: 0 }), 0);
  });

  it('gives keywords at most 50 points', () => {
    assert.equal(computeScore({ keywords: 100, sections: 0, rating: 0 }), 50);
  });

  it('gives sections at most 20 points', () => {
    assert.equal(computeScore({ keywords: 0, sections: 100, rating: 0 }), 20);
  });

  it('gives the AI rating at most 30 points', () => {
    assert.equal(computeScore({ keywords: 0, sections: 0, rating: 10 }), 30);
  });

  it('rounds to a whole number', () => {
    // 0.5·67 + 0.2·60 + 0.3·50 = 33.5 + 12 + 15 = 60.5 → 61
    assert.equal(computeScore({ keywords: 67, sections: 60, rating: 5 }), 61);
  });

  it('scales the code parts up to 100 when the AI rating is missing', () => {
    // (0.5·80 + 0.2·60) / 0.7 = 52 / 0.7 = 74.3 → 74
    assert.equal(computeScore({ keywords: 80, sections: 60, rating: null }), 74);
  });

  it('uses qualityScore for the AI part, so a 6.5 rating counts as 65', () => {
    // 0.3·65 = 19.5 → 20
    assert.equal(computeScore({ keywords: 0, sections: 0, rating: 6.5 }), 20);
  });

  it('still reaches 100 without the AI when the code parts are perfect', () => {
    assert.equal(computeScore({ keywords: 100, sections: 100, rating: null }), 100);
  });
});

describe('qualityScore', () => {
  it('turns a 0–10 rating of 6.5 into 65', () => {
    assert.equal(qualityScore(6.5), 65);
  });

  it('returns null when there is no rating', () => {
    assert.equal(qualityScore(null), null);
  });
});

describe('isEmptyProfile', () => {
  it('treats a profile with nothing in it as empty', () => {
    assert.equal(isEmptyProfile({}), true);
  });

  it('treats a profile with only contact details as empty', () => {
    const profile = { contact: { email: 'ayesha@example.com', phone: '+92 300 0000000' } };
    assert.equal(isEmptyProfile(profile), true);
  });

  it('does not treat a profile with only a name as empty', () => {
    assert.equal(isEmptyProfile({ name: 'Ayesha Khan' }), false);
  });

  it('does not treat a profile with only skills as empty', () => {
    assert.equal(isEmptyProfile({ skills: ['React'] }), false);
  });

  it('does not treat a profile with only education as empty', () => {
    assert.equal(isEmptyProfile({ education: [{ institution: 'Demo University' }] }), false);
  });

  it('does not treat a profile with only experience as empty', () => {
    assert.equal(isEmptyProfile({ experience: [{ company: 'Demo Labs' }] }), false);
  });

  it('does not treat a profile with only projects as empty', () => {
    assert.equal(isEmptyProfile({ projects: [{ name: 'StudyBuddy' }] }), false);
  });

  it('does not treat a full profile as empty', () => {
    assert.equal(isEmptyProfile(FULL_PROFILE), false);
  });
});

describe('codeFlaws', () => {
  // A weak CV: no projects, a "Responsible for" bullet with no numbers, only 3 skills.
  const WEAK_PROFILE = {
    name: 'Weak Demo',
    contact: { email: 'weak@example.com', phone: '', linkedin: '', github: '' },
    education: [{ institution: 'Demo University' }],
    skills: ['HTML', 'CSS', 'Word'],
    experience: [
      {
        company: 'Demo Shop',
        bullets: ['Responsible for the website', 'Answered customer emails'],
      },
    ],
    projects: [],
  };

  const flawIds = (profile) => codeFlaws(profile).map((flaw) => flaw.id);

  it('reports a missing projects section as a high-severity flaw', () => {
    const flaw = codeFlaws(WEAK_PROFILE).find((f) => f.id === 'missing-projects');
    assert.ok(flaw);
    assert.equal(flaw.severity, 'high');
  });

  it('reports each bullet without a number as a low-severity flaw', () => {
    const ids = flawIds(WEAK_PROFILE);
    assert.ok(ids.includes('bullet-no-metric-0-0'));
    assert.ok(ids.includes('bullet-no-metric-0-1'));
  });

  it('points a bullet flaw at the bullet it is about', () => {
    const flaw = codeFlaws(WEAK_PROFILE).find((f) => f.id === 'bullet-no-metric-0-1');
    assert.equal(flaw.path, 'experience.0.bullets.1');
  });

  it('reports at most 3 bullets without a number', () => {
    const profile = {
      ...WEAK_PROFILE,
      experience: [{ bullets: ['Built a', 'Built b', 'Built c', 'Built d', 'Built e'] }],
    };
    const noMetric = flawIds(profile).filter((id) => id.startsWith('bullet-no-metric'));
    assert.equal(noMetric.length, 3);
  });

  it('reports a bullet starting with "Responsible for" as a medium-severity flaw', () => {
    const flaw = codeFlaws(WEAK_PROFILE).find(
      (f) => f.path === 'experience.0.bullets.0' && f.severity === 'medium',
    );
    assert.ok(flaw, 'a medium flaw points at the "Responsible for" bullet');
  });

  it('reports a bullet starting with "Worked with" as a weak start', () => {
    const profile = { ...WEAK_PROFILE, experience: [{ bullets: ['Worked with the design team'] }] };
    assert.ok(flawIds(profile).includes('bullet-weak-start-0-0'));
  });

  it('reports fewer than 5 skills as a medium-severity flaw', () => {
    const flaw = codeFlaws(WEAK_PROFILE).find(
      (f) => f.severity === 'medium' && /skill/i.test(f.message) && !f.path,
    );
    assert.ok(flaw, 'a medium flaw mentions the skills count');
  });

  it('reports a missing LinkedIn and GitHub as a low-severity flaw', () => {
    const flaw = codeFlaws(WEAK_PROFILE).find((f) => /linkedin|github/i.test(f.message));
    assert.ok(flaw);
    assert.equal(flaw.severity, 'low');
  });

  it('gives every flaw a unique id', () => {
    const ids = flawIds(WEAK_PROFILE);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('finds no section, skills or bullet flaws in a complete profile', () => {
    assert.deepEqual(flawIds(FULL_PROFILE), []);
  });
});
