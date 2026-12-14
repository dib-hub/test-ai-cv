import express from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { Profile } from '../models/Profile.js';
import { profileSchema } from '../lib/profileSchema.js';

const router = express.Router();

// Every profile route needs a logged-in user.
router.use(requireAuth);

router.get('/', async (req, res) => {
  const profile = await Profile.findOne({ userId: req.userId });
  if (profile) {
    return res.json({ profile });
  }

  // Nothing saved yet: send an empty profile (not stored) so the form always has the same shape.
  const empty = new Profile({ userId: req.userId }).toJSON();
  res.json({ profile: { ...empty, id: null, createdAt: null, updatedAt: null } });
});

router.put('/', validate(profileSchema), async (req, res) => {
  // Upsert: update this user's profile, or create it if it doesn't exist yet.
  // The body has every field (zod filled the defaults), so this replaces the whole profile.
  const save = () =>
    Profile.findOneAndUpdate(
      { userId: req.userId },
      { ...req.body, userId: req.userId },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    );

  let profile;
  try {
    profile = await save();
  } catch (err) {
    // 11000 = duplicate key: two "first saves" raced and both tried to insert.
    // One of them won, so the profile now exists and a retry simply updates it.
    if (err.code !== 11000) throw err;
    profile = await save();
  }
  res.json({ profile });
});

router.delete('/', async (req, res) => {
  await Profile.deleteOne({ userId: req.userId });
  res.json({ ok: true });
});

export default router;
