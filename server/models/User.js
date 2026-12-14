import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

const userSchema = new mongoose.Schema(
  {
    // Stored trimmed + lower-cased (zod does that), so "Ayesha@X.com" and "ayesha@x.com" are one account.
    email: { type: String, required: true, unique: true },
    // We only ever store the bcrypt hash, never the password itself.
    passwordHash: { type: String, required: true },
    // Copied into every login token. Changing the password bumps it, which makes
    // all older tokens (other devices, a stolen cookie) stop working.
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON },
);

export const User = mongoose.model('User', userSchema);
