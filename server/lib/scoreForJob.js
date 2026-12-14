// Score a CV for one job (used by CV versions: the original profile and the tailored CV).
// Reuses the v3 ATS check; only the score and breakdown are kept
// (the analysis' suggestions are for the profile page, not for versions).
import { analyzeProfile } from './analyzeCv.js';
import { computeScore } from './ats.js';

// Shown next to the score comparison when the two scores aren't fully comparable.
export const SCORE_NOTES = {
  none: '',
  bothCodeOnly: 'AI rating unavailable — both scores use code checks only.',
  tailoredCodeOnly: 'Tailored score is code-only (AI busy); compare with care.',
};

// Turns a free-text target role ("Junior React Developer") into one of the role keys the ATS
// check knows. The key only matters when the job description names too few skills
// (then analyzeProfile falls back to that role's keyword list).
// Checked in order: "full stack" must win over "frontend"/"backend", "React Native" over "React".
const ROLE_PATTERNS = [
  ['fullstack', /full[\s-]?stack|\bmern\b|\bmean stack/],
  ['mobile', /mobile|android|\bios\b|flutter|react native|kotlin|swift/],
  ['devops', /devops|\bsre\b|site reliability|cloud|infrastructure|platform/],
  ['data', /data|machine learning|\bml\b|\bai\b|analyst|scientist/],
  ['frontend', /front[\s-]?end|\bui\b|react|angular|vue|web designer/],
  ['backend', /back[\s-]?end|\bapi\b|server|node|django|spring/],
];

export function roleKeyFor(targetRole = '') {
  const role = String(targetRole).toLowerCase();
  const match = ROLE_PATTERNS.find(([, pattern]) => pattern.test(role));
  return match ? match[0] : 'fullstack';
}

/**
 * Score a CV for one job → { score, breakdown, aiError }.
 * If the AI rating fails, analyzeProfile already falls back to the code-only score and
 * `aiError` says why (null when the AI rating worked).
 */
export async function scoreForJob(cv, { targetRole, jobDescription }) {
  const { score, breakdown, aiError } = await analyzeProfile(cv, {
    targetRole: roleKeyFor(targetRole),
    jobDescription,
  });
  return { score, breakdown, aiError: aiError ?? null };
}

/**
 * The same result without the AI rating: score from the code checks only, quality fields null.
 * Used so two scores can be compared fairly when only one of them got an AI rating.
 * No new AI call: the code parts are already in the breakdown.
 */
export function codeOnly({ breakdown }) {
  const score = computeScore({
    keywords: breakdown.keywords.score,
    sections: breakdown.sections.score,
    rating: null,
  });
  const quality = { ...breakdown.quality, score: null, rating: null, summary: '' };
  return { score, breakdown: { ...breakdown, quality }, aiError: null };
}
