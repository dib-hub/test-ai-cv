// Admin portal: every registered user, their profile and their saved CV versions.
// Mounted in app.js at /api/admin behind requireAuth + requireAdmin.
// This is the only place that reads other users' data, so it is read-only on purpose.
import express from 'express';
import mongoose from 'mongoose';
import { httpError } from '../lib/httpError.js';
import { CvVersion } from '../models/CvVersion.js';
import { Profile } from '../models/Profile.js';
import { User } from '../models/User.js';

const router = express.Router();

// Only these account fields go to the admin (never passwordHash or tokenVersion).
function accountSummary(user) {
  return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt };
}

// A malformed id can't match anything; checking first avoids a database cast error (500).
async function findById(Model, id) {
  return mongoose.isObjectIdOrHexString(id) ? Model.findById(id) : null;
}

// Loads the user in req.params.userId (404 if there is none).
async function loadUser(req, res, next) {
  const user = await findById(User, req.params.userId);
  if (!user) throw httpError(404, 'User not found');
  req.targetUser = user;
  next();
}

// All users, newest first, with their CV name and how many versions they saved.
router.get('/users', async (req, res) => {
  const [users, profiles, versionCounts] = await Promise.all([
    User.find().select('email role createdAt').sort({ createdAt: -1 }),
    Profile.find().select('userId name').lean(),
    CvVersion.aggregate([{ $group: { _id: '$userId', count: { $sum: 1 } } }]),
  ]);

  // Look-up tables by user id, so we don't query once per user.
  const nameByUser = new Map(profiles.map((p) => [p.userId.toString(), p.name]));
  const versionsByUser = new Map(versionCounts.map((v) => [v._id.toString(), v.count]));

  res.json({
    users: users.map((user) => ({
      ...accountSummary(user),
      name: nameByUser.get(user.id) ?? '',
      versionCount: versionsByUser.get(user.id) ?? 0,
    })),
  });
});

// One user: account, profile (null if they never saved one) and their versions (summary only).
router.get('/users/:userId', loadUser, async (req, res) => {
  const userId = req.targetUser._id;
  const [profile, versions] = await Promise.all([
    Profile.findOne({ userId }),
    CvVersion.find({ userId })
      .select('title targetRole atsScore baseScore createdAt')
      .sort({ createdAt: -1, _id: -1 }),
  ]);

  res.json({ user: accountSummary(req.targetUser), profile, versions });
});

// One full version. It must belong to that user, so a mismatched URL is a 404.
router.get('/users/:userId/versions/:versionId', loadUser, async (req, res) => {
  const version = await findById(CvVersion, req.params.versionId);
  if (!version || !version.userId.equals(req.targetUser._id)) {
    throw httpError(404, 'Version not found');
  }

  res.json({ user: accountSummary(req.targetUser), version });
});

export default router;
