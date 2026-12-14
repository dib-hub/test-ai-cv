import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

// One saved, job-specific version of a CV (created by POST /api/cv/tailor).
const cvVersionSchema = new mongoose.Schema(
  {
    // index: every query filters by userId, so this keeps lookups fast.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: '' },
    targetRole: { type: String, default: '' },
    jobDescription: { type: String, default: '' },
    // Mixed = free-form JSON: a full profile-shaped CV, checked with profileSchema before saving.
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
    atsScore: { type: Number, default: null }, // score of the tailored CV for this job
    baseScore: { type: Number, default: null }, // score of the original profile for the same job
    breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Explains when the two scores aren't fully comparable (AI rating missing); '' when they are.
    scoreNote: { type: String, default: '' },
    suggestions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // Technical skills the tailored CV shows that the user's profile didn't: the user reviews these.
    addedSkills: { type: [String], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON },
);

export const CvVersion = mongoose.model('CvVersion', cvVersionSchema);
