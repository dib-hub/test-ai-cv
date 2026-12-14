import { startTestDb, stopTestDb } from './helpers.js';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDb } from '../db.js';

describe('connectDb', () => {
  let uri;

  before(async () => {
    uri = await startTestDb();
  });

  after(async () => {
    await stopTestDb();
  });

  it('throws a clear error when no MongoDB uri is given', async () => {
    // The async wrapper catches both a sync throw and a rejected promise.
    await assert.rejects(
      async () => connectDb(),
      (err) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /missing|MONGODB_URI/i);
        return true;
      },
    );
  });

  it('connects to MongoDB when given a uri', async () => {
    await connectDb(uri);

    assert.equal(mongoose.connection.readyState, 1); // 1 = connected
  });

  it('reuses the existing connection on a second call with the same uri', async () => {
    const connectionBefore = mongoose.connection;
    let newConnections = 0;
    const countConnect = () => {
      newConnections += 1;
    };
    mongoose.connection.on('connected', countConnect);

    await connectDb(uri);

    mongoose.connection.off('connected', countConnect);
    assert.equal(newConnections, 0, 'should not open a new connection');
    assert.equal(mongoose.connection, connectionBefore);
    assert.equal(mongoose.connection.readyState, 1);
  });
});
