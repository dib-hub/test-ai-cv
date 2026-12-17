import { useTestDb } from './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { CvVersion } from '../models/CvVersion.js';
import { User } from '../models/User.js';
import { containsKey, registerAgent } from './authHelpers.js';

useTestDb();

// An admin plus a normal user (Ayesha) who has a profile and one saved version.
async function setup() {
  const admin = await registerAgent('admin@example.com');
  await User.updateOne({ email: 'admin@example.com' }, { role: 'admin' });

  const ayesha = await registerAgent('ayesha@example.com');
  await ayesha.agent.put('/api/profile').send({ name: 'Ayesha Khan', skills: ['React'] });
  const version = await CvVersion.create({
    userId: ayesha.user.id,
    title: 'Frontend CV',
    targetRole: 'Frontend Intern',
    jobDescription: 'React, CSS',
    content: { name: 'Ayesha Khan', skills: ['React', 'CSS'] },
    atsScore: 81,
    baseScore: 64,
  });

  return { admin, ayesha, version };
}

describe('admin access', () => {
  it('needs a login', async () => {
    const res = await request(app).get('/api/admin/users');
    assert.equal(res.status, 401);
  });

  it('refuses normal users', async () => {
    const { ayesha } = await setup();
    const res = await ayesha.agent.get('/api/admin/users');
    assert.equal(res.status, 403);
  });

  it('cannot be granted by sending a role when registering', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'sneaky@example.com', password: 'correct-horse-1', role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'user');
  });

  it('tells the client the role', async () => {
    const { admin } = await setup();
    const res = await admin.agent.get('/api/auth/me');
    assert.equal(res.body.user.role, 'admin');
  });
});

describe('admin portal', () => {
  it('lists every user with name and version count, without secrets', async () => {
    const { admin } = await setup();
    const res = await admin.agent.get('/api/admin/users');

    assert.equal(res.status, 200);
    assert.equal(res.body.users.length, 2);
    const ayesha = res.body.users.find((u) => u.email === 'ayesha@example.com');
    assert.equal(ayesha.name, 'Ayesha Khan');
    assert.equal(ayesha.versionCount, 1);
    assert.equal(containsKey(res.body, 'passwordHash'), false);
    assert.equal(containsKey(res.body, 'tokenVersion'), false);
  });

  it("shows one user's profile and versions", async () => {
    const { admin, ayesha } = await setup();
    const res = await admin.agent.get(`/api/admin/users/${ayesha.user.id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'ayesha@example.com');
    assert.equal(res.body.profile.name, 'Ayesha Khan');
    assert.equal(res.body.versions.length, 1);
    assert.equal(res.body.versions[0].atsScore, 81);
  });

  it('shows a full version', async () => {
    const { admin, ayesha, version } = await setup();
    const res = await admin.agent.get(`/api/admin/users/${ayesha.user.id}/versions/${version.id}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.version.content.skills, ['React', 'CSS']);
  });

  it('404s for unknown or malformed ids, and versions under the wrong user', async () => {
    const { admin, version } = await setup();
    const adminId = (await User.findOne({ email: 'admin@example.com' })).id;

    const unknown = await admin.agent.get('/api/admin/users/64b000000000000000000000');
    const malformed = await admin.agent.get('/api/admin/users/not-an-id');
    const wrongOwner = await admin.agent.get(`/api/admin/users/${adminId}/versions/${version.id}`);

    assert.equal(unknown.status, 404);
    assert.equal(malformed.status, 404);
    assert.equal(wrongOwner.status, 404);
  });
});
