import { useTestDb } from './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { CvVersion } from '../models/CvVersion.js';
import { registerAgent, containsKey } from './authHelpers.js';

useTestDb();

// Two users: Ayesha (A) owns the data, Bilal (B) tries to reach it.
async function twoUsers() {
  const a = await registerAgent('ayesha@example.com');
  const b = await registerAgent('bilal@example.com');
  return { a, b };
}

// v1 has no create route for versions, so we insert them with the model.
function createVersion(userId, fields = {}) {
  return CvVersion.create({
    userId,
    title: 'Frontend CV',
    targetRole: 'Frontend Intern',
    jobDescription: 'React, CSS',
    content: { summary: 'Demo' },
    atsScore: 72,
    breakdown: { keywords: 40, sections: 20, ai: 12 },
    suggestions: [],
    ...fields,
  });
}

describe('profile ownership', () => {
  it("never shows user A's profile to user B", async () => {
    const { a, b } = await twoUsers();
    await a.agent.put('/api/profile').send({ name: 'Ayesha Khan', skills: ['React'] });

    const res = await b.agent.get('/api/profile');

    assert.equal(res.status, 200);
    assert.equal(res.body.profile.id, null);
    assert.equal(res.body.profile.name, '');
    assert.deepEqual(res.body.profile.skills, []);
  });

  it("does not let user B's DELETE remove user A's profile", async () => {
    const { a, b } = await twoUsers();
    await a.agent.put('/api/profile').send({ name: 'Ayesha Khan' });

    await b.agent.delete('/api/profile');

    const res = await a.agent.get('/api/profile');
    assert.equal(res.body.profile.name, 'Ayesha Khan');
  });

  it("does not let user B's PUT overwrite user A's profile", async () => {
    const { a, b } = await twoUsers();
    await a.agent.put('/api/profile').send({ name: 'Ayesha Khan' });

    await b.agent.put('/api/profile').send({ name: 'Bilal' });

    const res = await a.agent.get('/api/profile');
    assert.equal(res.body.profile.name, 'Ayesha Khan');
  });
});

describe('CV version ownership', () => {
  it("answers 404 when user B reads user A's version", async () => {
    const { a, b } = await twoUsers();
    const version = await createVersion(a.user.id);

    const res = await b.agent.get(`/api/cv/versions/${version.id}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
  });

  it("answers 404 when user B deletes user A's version, and the version survives", async () => {
    const { a, b } = await twoUsers();
    const version = await createVersion(a.user.id);

    const res = await b.agent.delete(`/api/cv/versions/${version.id}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
    assert.ok(await CvVersion.findById(version.id), "A's version should still exist");
  });

  it('lets the owner read their own version, without userId', async () => {
    const { a } = await twoUsers();
    const version = await createVersion(a.user.id);

    const res = await a.agent.get(`/api/cv/versions/${version.id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.version.id, version.id);
    assert.equal(res.body.version.title, 'Frontend CV');
    assert.equal(containsKey(res.body, 'userId'), false);
  });

  it('lets the owner delete their own version', async () => {
    const { a } = await twoUsers();
    const version = await createVersion(a.user.id);

    const res = await a.agent.delete(`/api/cv/versions/${version.id}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
    assert.equal(await CvVersion.findById(version.id), null);
  });

  it('answers 404 (not 500) for a malformed id', async () => {
    const { a } = await twoUsers();

    const get = await a.agent.get('/api/cv/versions/not-an-id');
    const del = await a.agent.delete('/api/cv/versions/not-an-id');

    assert.equal(get.status, 404);
    assert.deepEqual(get.body, { error: 'Not found' });
    assert.equal(del.status, 404);
    assert.deepEqual(del.body, { error: 'Not found' });
  });

  it('answers 404 for a well-formed id that does not exist', async () => {
    const { a } = await twoUsers();
    const unknownId = new mongoose.Types.ObjectId().toString();

    const res = await a.agent.get(`/api/cv/versions/${unknownId}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
  });

  it("lists only the user's own versions, newest first, without userId", async () => {
    const { a, b } = await twoUsers();
    const older = await createVersion(a.user.id, {
      title: 'Older',
      createdAt: new Date('2026-01-01'),
    });
    const newer = await createVersion(a.user.id, {
      title: 'Newer',
      createdAt: new Date('2026-06-01'),
    });
    await createVersion(b.user.id, { title: "Bilal's CV" });

    const res = await a.agent.get('/api/cv/versions');

    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.versions.map((v) => v.id),
      [newer.id, older.id],
    );
    assert.equal(containsKey(res.body, 'userId'), false);
    for (const v of res.body.versions) {
      assert.deepEqual(Object.keys(v).sort(), [
        'atsScore',
        'baseScore', // added in v4 for the before/after comparison
        'createdAt',
        'id',
        'targetRole',
        'title',
      ]);
    }
  });
});

describe('protected routes when logged out', () => {
  const routes = [
    ['get', '/api/profile'],
    ['put', '/api/profile'],
    ['delete', '/api/profile'],
    ['get', '/api/cv/versions'],
    ['get', `/api/cv/versions/${new mongoose.Types.ObjectId()}`],
    ['delete', `/api/cv/versions/${new mongoose.Types.ObjectId()}`],
    ['put', '/api/auth/password'],
  ];

  for (const [method, path] of routes) {
    it(`answers 401 "Please log in" for ${method.toUpperCase()} ${path}`, async () => {
      const res = await request(app)[method](path).send({});

      assert.equal(res.status, 401);
      assert.deepEqual(res.body, { error: 'Please log in' });
    });
  }
});
