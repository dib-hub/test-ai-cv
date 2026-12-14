import express from 'express';
import { z } from 'zod';
import { analyzeProfile } from '../lib/analyzeCv.js';
import { isEmptyProfile } from '../lib/ats.js';
import { extractText } from '../lib/extractText.js';
import { httpError } from '../lib/httpError.js';
import { parseCv } from '../lib/parseCv.js';
import { loadOwned } from '../middleware/loadOwned.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { uploadCv } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { CvVersion } from '../models/CvVersion.js';
import { Profile } from '../models/Profile.js';

const MIN_TEXT_CHARS = 50; // less than this = scanned/image PDF

const TARGET_ROLES = ['frontend', 'backend', 'fullstack', 'mobile', 'data', 'devops'];

const analyzeSchema = z.object({
  targetRole: z.enum(TARGET_ROLES, { error: 'Please choose a target role' }),
  jobDescription: z
    .string({ error: 'Job description must be text' })
    .trim()
    .max(15_000, 'Job description is too long (max 15 000 characters)')
    .optional(),
});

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

  const profile = await parseCv(text);
  res.json({
    profile,
    meta: { fileName: req.file.originalname, fileType: req.fileType, characters: text.length },
  });
});

// ATS check of the saved profile. Nothing is stored: accepted suggestions are
// saved by the client through PUT /api/profile.
router.post('/analyze', validate(analyzeSchema), async (req, res) => {
  const doc = await Profile.findOne({ userId: req.userId });
  const profile = doc?.toObject();
  if (!profile || isEmptyProfile(profile)) {
    throw httpError(400, 'Please save your profile first');
  }

  res.json(await analyzeProfile(profile, req.body));
});

// List view: only the summary fields, newest first.
router.get('/versions', async (req, res) => {
  const versions = await CvVersion.find({ userId: req.userId })
    .select('title targetRole atsScore createdAt')
    .sort({ createdAt: -1, _id: -1 });
  res.json({ versions });
});

// loadOwned only finds versions that belong to this user (404 otherwise).
router.get('/versions/:id', loadOwned(CvVersion), (req, res) => {
  res.json({ version: req.doc });
});

router.delete('/versions/:id', loadOwned(CvVersion), async (req, res) => {
  await req.doc.deleteOne();
  res.json({ ok: true });
});

export default router;
