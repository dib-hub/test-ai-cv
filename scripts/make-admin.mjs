// Gives an existing account the admin role (or takes it away with --remove).
//
//   npm run make-admin -- someone@example.com
//   npm run make-admin -- someone@example.com --remove
//
// Uses MONGODB_URI when it is set (e.g. production Atlas), otherwise the local dev
// database in .data/mongo. Stop `npm run dev` first when using the local one:
// only one process can open that folder at a time.
// The person must register in the app first; this script never creates accounts.
import mongoose from 'mongoose';
import { connectDb } from '../server/db.js';
import { startLocalMongo } from '../server/lib/localMongo.js';
import { User } from '../server/models/User.js';

const args = process.argv.slice(2);
const email = args
  .find((arg) => !arg.startsWith('--'))
  ?.trim()
  .toLowerCase();
const role = args.includes('--remove') ? 'user' : 'admin';

if (!email) {
  console.error('Usage: npm run make-admin -- <email> [--remove]');
  process.exit(1);
}

let localMongo = null;

try {
  let uri = process.env.MONGODB_URI;
  if (uri) {
    console.log('Using MONGODB_URI'); // never print the URI itself: it contains a password
  } else {
    console.log('Using local MongoDB in .data/mongo');
    localMongo = await startLocalMongo();
    uri = localMongo.uri;
  }
  await connectDb(uri);

  const user = await User.findOneAndUpdate({ email }, { role }, { returnDocument: 'after' });
  if (!user) {
    console.error(`No account for ${email}. Register it in the app first, then run this again.`);
    process.exitCode = 1;
  } else {
    console.log(`${user.email} is now: ${user.role}`);
  }
} catch (err) {
  console.error('Failed:', err.message);
  if (!process.env.MONGODB_URI) {
    console.error('If `npm run dev` is running, stop it first (it holds the local database).');
  }
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await localMongo?.stop();
}
