import { useTestDb } from './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../models/Profile.js';
import { registerAgent, containsKey } from './authHelpers.js';

useTestDb();

// What an empty, never-saved profile looks like (minus id/createdAt/updatedAt).
const EMPTY_FIELDS = {
  name: '',
  contact: { email: '', phone: '', location: '', linkedin: '', github: '', website: '' },
  education: [],
  skills: [],
  experience: [],
  projects: [],
};

const AYESHA = {
  name: 'Ayesha Khan',
  contact: {
    email: 'ayesha@example.com',
    phone: '+92 300 0000000',
    location: 'Lahore',
    linkedin: 'linkedin.com/in/ayesha-demo',
    github: 'github.com/ayesha-demo',
    website: '',
  },
  education: [
    {
      institution: 'Demo University',
      degree: 'BS',
      field: 'Computer Science',
      startDate: '2022',
      endDate: 'Present',
      grade: '3.6 CGPA',
    },
  ],
  skills: ['React', 'JavaScript', 'CSS'],
  experience: [
    {
      company: 'Demo Labs',
      title: 'Frontend Intern',
      location: 'Remote',
      startDate: 'Jun 2024',
      endDate: 'Aug 2024',
      bullets: ['Built a dashboard in React'],
    },
  ],
  projects: [
    {
      name: 'Portfolio',
      description: 'Personal site',
      tech: ['React', 'Vite'],
      link: 'https://example.com',
    },
  ],
};

// Drop the server-generated fields so we can compare just the content.
function contentOf(profile) {
  const { id, createdAt, updatedAt, ...rest } = profile;
  return rest;
}

describe('GET /api/profile', () => {
  it('returns an empty profile with id null before anything is saved', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent.get('/api/profile');

    assert.equal(res.status, 200);
    assert.equal(res.body.profile.id, null);
    assert.deepEqual(contentOf(res.body.profile), EMPTY_FIELDS);
  });
});

describe('PUT /api/profile', () => {
  it('saves the profile so a later GET returns the same data', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const put = await agent.put('/api/profile').send(AYESHA);
    assert.equal(put.status, 200);
    assert.equal(typeof put.body.profile.id, 'string');
    assert.deepEqual(contentOf(put.body.profile), AYESHA);

    const get = await agent.get('/api/profile');
    assert.equal(get.status, 200);
    assert.equal(get.body.profile.id, put.body.profile.id);
    assert.deepEqual(contentOf(get.body.profile), AYESHA);
  });

  it('replaces the whole profile on a second PUT', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await agent.put('/api/profile').send(AYESHA);

    const res = await agent.put('/api/profile').send({ name: 'Ayesha K.' });

    assert.equal(res.status, 200);
    assert.deepEqual(contentOf(res.body.profile), { ...EMPTY_FIELDS, name: 'Ayesha K.' });
  });

  it('strips unknown keys from the body', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent
      .put('/api/profile')
      .send({ name: 'Ayesha', isAdmin: true, contact: { email: 'a@example.com', fax: '123' } });

    assert.equal(res.status, 200);
    assert.equal(res.body.profile.isAdmin, undefined);
    assert.equal(res.body.profile.contact.fax, undefined);

    const get = await agent.get('/api/profile');
    assert.equal(get.body.profile.isAdmin, undefined);
    assert.equal(get.body.profile.contact.fax, undefined);
  });

  it("ignores a userId in the body (you can't save a profile for someone else)", async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    const { agent: other } = await registerAgent('bilal@example.com');

    await agent.put('/api/profile').send({ name: 'Ayesha', userId: 'someone-else' });

    const mine = await agent.get('/api/profile');
    const theirs = await other.get('/api/profile');
    assert.equal(mine.body.profile.name, 'Ayesha');
    assert.equal(theirs.body.profile.id, null);
  });

  it("fills missing fields with '' and []", async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent
      .put('/api/profile')
      .send({ name: 'Ayesha', experience: [{ company: 'Demo Labs' }] });

    assert.equal(res.status, 200);
    const profile = res.body.profile;
    assert.deepEqual(profile.contact, EMPTY_FIELDS.contact);
    assert.deepEqual(profile.skills, []);
    assert.deepEqual(profile.education, []);
    assert.deepEqual(profile.projects, []);
    assert.deepEqual(profile.experience, [
      { company: 'Demo Labs', title: '', location: '', startDate: '', endDate: '', bullets: [] },
    ]);
  });

  it('trims whitespace from strings', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent.put('/api/profile').send({ name: '  Ayesha  ', skills: [' React '] });

    assert.equal(res.body.profile.name, 'Ayesha');
    assert.deepEqual(res.body.profile.skills, ['React']);
  });

  it('rejects more than 100 skills with 400 and an error that names the Skills field', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    const skills = Array.from({ length: 101 }, (_, i) => `Skill ${i}`);

    const res = await agent.put('/api/profile').send({ skills });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
    assert.match(res.body.error, /\bSkills\b/);
  });

  it('rejects a name longer than 120 characters with 400', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const res = await agent.put('/api/profile').send({ name: 'a'.repeat(121) });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
  });

  it('does not save anything when validation fails', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await agent.put('/api/profile').send({ skills: Array(101).fill('x') });

    const res = await agent.get('/api/profile');

    assert.equal(res.body.profile.id, null);
  });
});

describe('DELETE /api/profile', () => {
  it('deletes the profile so GET returns the empty shape again', async () => {
    const { agent } = await registerAgent('ayesha@example.com');
    await agent.put('/api/profile').send(AYESHA);

    const del = await agent.delete('/api/profile');
    assert.equal(del.status, 200);
    assert.deepEqual(del.body, { ok: true });

    const get = await agent.get('/api/profile');
    assert.equal(get.body.profile.id, null);
    assert.deepEqual(contentOf(get.body.profile), EMPTY_FIELDS);
  });
});

describe('profile responses', () => {
  it('never contain userId', async () => {
    const { agent } = await registerAgent('ayesha@example.com');

    const empty = await agent.get('/api/profile');
    const put = await agent.put('/api/profile').send(AYESHA);
    const get = await agent.get('/api/profile');

    for (const res of [empty, put, get]) {
      assert.equal(containsKey(res.body, 'userId'), false);
      assert.equal(containsKey(res.body, '_id'), false);
      assert.equal(containsKey(res.body, '__v'), false);
    }
  });
});

describe('PUT /api/profile at the same moment', () => {
  it('saves both of two simultaneous first PUTs and keeps exactly one profile', async () => {
    const { agent, user } = await registerAgent('ayesha@example.com');
    // Make sure the unique index on userId exists, as it would in production.
    await Profile.init();

    const [first, second] = await Promise.all([
      agent.put('/api/profile').send({ name: 'Ayesha One' }),
      agent.put('/api/profile').send({ name: 'Ayesha Two' }),
    ]);

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(await Profile.countDocuments({ userId: user.id }), 1);
  });
});
