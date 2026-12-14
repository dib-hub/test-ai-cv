// Vercel turns every file in api/ into a serverless function.
// This is the only one: Vercel hands every /api request to our Express app.
// (The database connection happens inside the app, in middleware/ensureDb.js.)
export { default } from '../server/app.js';
