// Saved, job-specific CV versions: list, read, edit, delete.
// Mounted inside cv.js at /api/cv/versions (after requireAuth), so every route needs a login.
// Versions are created by POST /api/cv/tailor.
import express from 'express';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { profileSchema } from '../lib/profileSchema.js';
import { codeOnly, SCORE_NOTES, scoreForJob } from '../lib/scoreForJob.js';
import { findAddedSkills } from '../lib/tailorCv.js';
import { loadOwned } from '../middleware/loadOwned.js';
import { aiLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { CvVersion } from '../models/CvVersion.js';
import { Profile } from '../models/Profile.js';

const editSchema = z
  .object({
    title: z
      .string({ error: 'Title must be text' })
      .trim()
      .min(1, 'Title: please enter a title')
      .max(120, 'Title is too long (max 120 characters)')
      .optional(),
    content: profileSchema.optional(),
  })
  .refine((body) => body.title !== undefined || body.content !== undefined, {
    error: 'Nothing to update: send a title or content',
  });

// True when the request sends content that differs from what's saved (only then do we re-score with AI).
function contentChanged(req) {
  const { content } = req.body;
  return content !== undefined && !isDeepStrictEqual(content, req.doc.content);
}

const router = express.Router();

// List view: only the summary fields, newest first.
router.get('/', async (req, res) => {
  const versions = await CvVersion.find({ userId: req.userId })
    .select('title targetRole atsScore baseScore createdAt')
    .sort({ createdAt: -1, _id: -1 });
  res.json({ versions });
});

// loadOwned only finds versions that belong to this user (404 otherwise).
router.get('/:id', loadOwned(CvVersion), (req, res) => {
  res.json({ version: req.doc });
});

// Rename a version and/or save edited content.
// New content is re-scored against the version's job description, and its added skills
// are recomputed against the user's CURRENT profile (it may have changed since tailoring).
router.patch('/:id', loadOwned(CvVersion), validate(editSchema), async (req, res) => {
  const version = req.doc;
  const { title, content } = req.body;

  if (title !== undefined) version.title = title;

  if (contentChanged(req)) {
    // Renaming is free: only changed content is re-scored by the AI, so only that counts.
    await aiLimit.use(req, res);
    const profileDoc = await Profile.findOne({ userId: req.userId });
    let tailored = await scoreForJob(content, {
      targetRole: version.targetRole,
      jobDescription: version.jobDescription,
    });

    // baseScore isn't re-scored here, so keep the comparison honest:
    // - base was code-only (AI failed at tailoring) → make the new score code-only too.
    // - base had an AI rating but this re-score didn't → warn that the scores differ in kind.
    const baseIsCodeOnly = version.scoreNote === SCORE_NOTES.bothCodeOnly;
    if (baseIsCodeOnly) {
      tailored = codeOnly(tailored);
    } else {
      version.scoreNote = tailored.aiError ? SCORE_NOTES.tailoredCodeOnly : SCORE_NOTES.none;
    }

    version.content = content;
    version.atsScore = tailored.score;
    version.breakdown = tailored.breakdown;
    version.addedSkills = findAddedSkills(profileDoc?.toObject() ?? {}, content);
  }

  await version.save();
  res.json({ version });
});

router.delete('/:id', loadOwned(CvVersion), async (req, res) => {
  await req.doc.deleteOne();
  res.json({ ok: true });
});

export default router;
