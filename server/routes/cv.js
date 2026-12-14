import express from 'express';
import { loadOwned } from '../middleware/loadOwned.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { CvVersion } from '../models/CvVersion.js';

const router = express.Router();

router.use(requireAuth);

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
