// Shared test setup: dummy secrets and an in-memory MongoDB.
// Never reads .env — tests run fully offline with fake values.
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { before, after, beforeEach } from 'node:test';
import { connectDb } from '../db.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

let memoryServer = null;

// Start a throwaway MongoDB and return its connection string.
export async function startTestDb() {
  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create();
  }
  return memoryServer.getUri();
}

// Close mongoose and shut the in-memory MongoDB down.
export async function stopTestDb() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

// Empty every collection so each test starts from a clean database.
export async function clearDb() {
  const collections = Object.values(mongoose.connection.collections);
  for (const collection of collections) {
    await collection.deleteMany({});
  }
}

// One-line setup for test files that talk to the database:
// start MongoDB before the file, wipe it before each test, stop it at the end.
export function useTestDb() {
  before(async () => {
    const uri = await startTestDb();
    await connectDb(uri);
  });
  beforeEach(clearDb);
  after(stopTestDb);
}
