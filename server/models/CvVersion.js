import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

// One saved, job-specific version of a CV (created from v2 onwards).
const cvVersionSchema = new mongoose.Schema(
  {
    // index: every query filters by userId, so this keeps lookups fast.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: '' },
    targetRole: { type: String, default: '' },
    jobDescription: { type: String, default: '' },
    // Mixed = free-form JSON (checked with zod before saving, from v2).
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
    atsScore: { type: Number, default: null },
    breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    suggestions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON },
);

export const CvVersion = mongoose.model('CvVersion', cvVersionSchema);
