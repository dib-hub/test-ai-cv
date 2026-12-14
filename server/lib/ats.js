// ATS scoring: pure functions, no AI and no database, so they are easy to test.
// The AI only gives a 0–10 quality rating; the final score is always computed here.
import { findSkills } from './skills.js';

// The weights of the three parts of the score.
// "AI gives judgement, code gives consistency":
// 70% of the score is deterministic code (same CV → same number), 30% is the AI's opinion.
export const WEIGHTS = { keywords: 50, sections: 20, quality: 30 };

export const SECTION_NAMES = ['contact', 'skills', 'education', 'experience', 'projects'];

const hasText = (value) => typeof value === 'string' && value.trim() !== '';

// A list item counts if at least one of its fields has text (an all-empty row doesn't).
const hasFilledItem = (list) =>
  (list ?? []).some((item) =>
    Object.values(item ?? {}).some((value) =>
      Array.isArray(value) ? value.some(hasText) : hasText(value),
    ),
  );

function isSectionPresent(profile, section) {
  if (section === 'contact')
    return hasText(profile.contact?.email) || hasText(profile.contact?.phone);
  if (section === 'skills') return (profile.skills ?? []).some(hasText);
  return hasFilledItem(profile[section]);
}

/**
 * A profile with no name, skills, education, experience or projects has nothing to analyse.
 * Contact details alone don't count.
 */
export function isEmptyProfile(profile = {}) {
  return (
    !hasText(profile.name) &&
    (profile.skills ?? []).length === 0 &&
    (profile.education ?? []).length === 0 &&
    (profile.experience ?? []).length === 0 &&
    (profile.projects ?? []).length === 0
  );
}

/** 20 points for each of the five sections that is filled in. */
export function sectionCompleteness(profile = {}) {
  const present = SECTION_NAMES.filter((section) => isSectionPresent(profile, section));
  const missing = SECTION_NAMES.filter((section) => !present.includes(section));
  return { score: (present.length / SECTION_NAMES.length) * 100, present, missing };
}

/**
 * How many of the wanted keywords appear in the CV text.
 * `matches` are the offsets of every found keyword, for highlighting in the UI.
 */
export function keywordCoverage(cvText, keywords) {
  const wanted = new Set(keywords);
  const matches = findSkills(cvText)
    .filter((match) => wanted.has(match.name))
    .map((match) => ({ keyword: match.name, start: match.start, end: match.end }));

  const inCv = new Set(matches.map((match) => match.keyword));
  const found = keywords.filter((keyword) => inCv.has(keyword));
  const missing = keywords.filter((keyword) => !inCv.has(keyword));

  // No keywords to look for = nothing is missing.
  const score = keywords.length === 0 ? 100 : Math.round((100 * found.length) / keywords.length);
  return { score, found, missing, matches };
}

/**
 * The final 0–100 score from the three parts.
 * keywords and sections are 0–100; rating is the AI's 0–10 (or null if the AI failed).
 */
export function computeScore({ keywords, sections, rating }) {
  const codePart = (WEIGHTS.keywords / 100) * keywords + (WEIGHTS.sections / 100) * sections;

  // No AI rating: scale the code parts up so they fill the full 0–100 range (divide by 0.7).
  if (rating === null || rating === undefined) {
    return Math.round(codePart / ((WEIGHTS.keywords + WEIGHTS.sections) / 100));
  }

  return Math.round(codePart + (WEIGHTS.quality / 100) * qualityScore(rating));
}

/**
 * The AI's 0–10 rating as a 0–100 score, or null when there is no rating.
 * Used for both the score and the breakdown, so they always agree.
 */
export function qualityScore(rating) {
  if (rating === null || rating === undefined) return null;
  return Math.round(rating * 10);
}

// --- Flaws found by code ---------------------------------------------------------

const SECTION_MESSAGES = {
  contact: 'Add an email address or phone number so recruiters can contact you.',
  skills: 'Add a skills section listing the tools and technologies you know.',
  education: 'Add your education.',
  experience: 'Add work experience (internships, part-time jobs or volunteering count).',
  projects: 'Add a few projects that show what you have built.',
};

const WEAK_START = /^(responsible for|worked on|worked with|helped)\b/i;
const MAX_NO_METRIC_FLAWS = 3; // more would drown out the other advice
const MAX_BULLET_LENGTH = 300;
const MIN_SKILLS = 5;

/** Simple, explainable checks. Each flaw has a stable id so the UI can key on it. */
export function codeFlaws(profile = {}) {
  const flaws = [];
  const { missing } = sectionCompleteness(profile);

  for (const section of missing) {
    flaws.push({ id: `missing-${section}`, severity: 'high', message: SECTION_MESSAGES[section] });
  }

  if (!hasText(profile.contact?.linkedin) && !hasText(profile.contact?.github)) {
    flaws.push({
      id: 'missing-links',
      severity: 'low',
      message: 'Add a LinkedIn or GitHub link so recruiters can see more of your work.',
    });
  }

  const skillCount = (profile.skills ?? []).filter(hasText).length;
  if (skillCount > 0 && skillCount < MIN_SKILLS) {
    flaws.push({
      id: 'few-skills',
      severity: 'medium',
      message: `Only ${skillCount} skill${skillCount === 1 ? '' : 's'} listed — aim for at least ${MIN_SKILLS}.`,
    });
  }

  let noMetricCount = 0;
  (profile.experience ?? []).forEach((job, jobIndex) => {
    (job.bullets ?? []).forEach((bullet, bulletIndex) => {
      if (!hasText(bullet)) return;
      const where = `${jobIndex}-${bulletIndex}`;
      const path = `experience.${jobIndex}.bullets.${bulletIndex}`;

      if (WEAK_START.test(bullet.trim())) {
        flaws.push({
          id: `bullet-weak-start-${where}`,
          severity: 'medium',
          message:
            'Start with a strong action verb (e.g. "Built", "Led") instead of a weak phrase.',
          path,
        });
      }
      if (bullet.length > MAX_BULLET_LENGTH) {
        flaws.push({
          id: `bullet-too-long-${where}`,
          severity: 'low',
          message: `This bullet is over ${MAX_BULLET_LENGTH} characters — keep it to one or two lines.`,
          path,
        });
      }
      if (!/\d/.test(bullet) && noMetricCount < MAX_NO_METRIC_FLAWS) {
        noMetricCount += 1;
        flaws.push({
          id: `bullet-no-metric-${where}`,
          severity: 'low',
          message: 'Add a number to show impact (users, %, time saved…).',
          path,
        });
      }
    });
  });

  return flaws;
}
