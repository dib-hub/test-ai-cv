import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

// Small helper: an optional text field that defaults to ''.
const text = { type: String, default: '' };

// `_id: false`: list items (a school, a job…) don't need their own ids.
const educationSchema = new mongoose.Schema(
  { institution: text, degree: text, field: text, startDate: text, endDate: text, grade: text },
  { _id: false },
);

const experienceSchema = new mongoose.Schema(
  { company: text, title: text, location: text, startDate: text, endDate: text, bullets: [String] },
  { _id: false },
);

const projectSchema = new mongoose.Schema(
  { name: text, description: text, tech: [String], link: text },
  { _id: false },
);

const profileSchema = new mongoose.Schema(
  {
    // unique: each user has exactly one profile.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: text,
    contact: {
      email: text,
      phone: text,
      location: text,
      linkedin: text,
      github: text,
      website: text,
    },
    education: [educationSchema],
    skills: [String],
    experience: [experienceSchema],
    projects: [projectSchema],
  },
  { timestamps: true, toJSON },
);

export const Profile = mongoose.model('Profile', profileSchema);
