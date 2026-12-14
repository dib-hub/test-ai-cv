import express from 'express';
import { z } from 'zod';
import { analyzeProfile } from '../lib/analyzeCv.js';
import { isEmptyProfile } from '../lib/ats.js';
import { extractText } from '../lib/extractText.js';
import { httpError } from '../lib/httpError.js';
import { parseCv } from '../lib/parseCv.js';
import { codeOnly, SCORE_NOTES, scoreForJob } from '../lib/scoreForJob.js';
import { askTailoring, buildTailoredCv } from '../lib/tailorCv.js';
import { aiLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { uploadCv } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { CvVersion } from '../models/CvVersion.js';
import { Profile } from '../models/Profile.js';
import versionRoutes from './versions.js';

const MIN_TEXT_CHARS = 50; // less than this = scanned/image PDF
const MAX_VERSIONS = 20; // saved CV versions per user: keeps storage and AI use in check

const TARGET_ROLES = ['frontend', 'backend', 'fullstack', 'mobile', 'data', 'devops'];

const analyzeSchema = z.object({
  targetRole: z.enum(TARGET_ROLES, { error: 'Please choose a target role' }),
  jobDescription: z
    .string({ error: 'Job description must be text' })
    .trim()
    .max(15_000, 'Job description is too long (max 15 000 characters)')
    .optional(),
});

const tailorSchema = z.object({
  targetRole: z
    .string({ error: 'Please enter a target role' })
    .trim()
    .min(2, 'Target role: please enter at least 2 characters')
    .max(100, 'Target role is too long (max 100 characters)'),
  jobDescription: z
    .string({ error: 'Job description: please paste at least 50 characters' })
    .trim()
    .min(50, 'Job description: please paste at least 50 characters')
    .max(15_000, 'Job description is too long (max 15 000 characters)'),
  title: z
    .string({ error: 'Title must be text' })
    .trim()
    .max(120, 'Title is too long (max 120 characters)')
    .optional(),
});

// "14 Dec 2026"
const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

// The user's saved profile as a plain object, or a 400 when there is nothing to work with.
async function loadProfile(userId) {
  const doc = await Profile.findOne({ userId });
  const profile = doc?.toObject();
  if (!profile || isEmptyProfile(profile)) {
    throw httpError(400, 'Please save your profile first');
  }
  return profile;
}

const router = express.Router();

router.use(requireAuth);

// Upload a CV and get back the parsed profile for the review screen.
// Nothing is saved here: the user checks the result, then saves it with PUT /api/profile.
// uploadCv runs after requireAuth (router-level), so anonymous uploads are never read.
router.post('/parse', uploadCv, async (req, res) => {
  const text = await extractText(req.file.buffer, req.fileType);

  // Scanned PDFs are just images: almost no text comes out.
  if (text.replace(/\s/g, '').length < MIN_TEXT_CHARS) {
    throw httpError(400, 'Please upload a text-based PDF or DOCX');
  }

  // Only count requests that will call the AI: the checks above refuse bad files for free.
  await aiLimit.use(req, res);

  const profile = await parseCv(text);
  res.json({
    profile,
    meta: { fileName: req.file.originalname, fileType: req.fileType, characters: text.length },
  });
});

// ATS check of the saved profile. Nothing is stored: accepted suggestions are
// saved by the client through PUT /api/profile.
router.post('/analyze', validate(analyzeSchema), async (req, res) => {
  const profile = await loadProfile(req.userId);
  await aiLimit.use(req, res); // only count requests that will call the AI
  res.json(await analyzeProfile(profile, req.body));
});

// Tailor the saved profile to one job and save it as a new CV version.
// Tailoring needs the AI: if that call fails, the AiError (429/502/503) is the response and nothing is saved.
router.post('/tailor', validate(tailorSchema), async (req, res) => {
  const profile = await loadProfile(req.userId);

  // Check the cap BEFORE calling the AI, so a full account never spends an AI call.
  const versionCount = await CvVersion.countDocuments({ userId: req.userId });
  if (versionCount >= MAX_VERSIONS) {
    throw httpError(
      400,
      `You have ${MAX_VERSIONS} saved versions — delete one to tailor a new CV.`,
    );
  }

  await aiLimit.use(req, res); // only count requests that will call the AI
  const { targetRole, jobDescription } = req.body;

  const aiAnswer = await askTailoring(profile, { targetRole, jobDescription });
  const { content, addedSkills } = buildTailoredCv(profile, aiAnswer);

  // Score the original and the tailored CV for the same job, at the same time.
  // If the AI rating fails here, the scores fall back to code only — the version is still saved.
  let [base, tailored] = await Promise.all([
    scoreForJob(profile, { targetRole, jobDescription }),
    scoreForJob(content, { targetRole, jobDescription }),
  ]);

  // Compare apples to apples: if either score is missing the AI rating, use code checks for both.
  let scoreNote = SCORE_NOTES.none;
  if (base.aiError || tailored.aiError) {
    base = codeOnly(base);
    tailored = codeOnly(tailored);
    scoreNote = SCORE_NOTES.bothCodeOnly;
  }

  const version = await CvVersion.create({
    userId: req.userId,
    title: req.body.title || `${targetRole} — ${shortDate.format(new Date())}`,
    targetRole,
    jobDescription,
    content,
    atsScore: tailored.score,
    baseScore: base.score,
    breakdown: tailored.breakdown,
    scoreNote,
    suggestions: [],
    addedSkills,
  });
  res.status(201).json({ version });
});

// List, read, edit and delete saved versions (still behind requireAuth above).
router.use('/versions', versionRoutes);

export default router;
