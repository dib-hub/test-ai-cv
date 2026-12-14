import './helpers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCv } from '../lib/parseCv.js';
import { fakeAi, sentText, GOOD_ANSWER, MESSY_ANSWER } from './fakeAi.js';
import { CV_LINES, DISTINCTIVE_PHRASE } from './fixtures.js';

const CV_TEXT = CV_LINES.join('\n');
const MAX_CHARS = 20000;

describe('parseCv', () => {
  it('sends the CV text to the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    await parseCv(CV_TEXT);
    assert.equal(calls.callCount(), 1);
    assert.ok(sentText(calls.calls[0]).includes(DISTINCTIVE_PHRASE));
  });

  it('asks the AI for JSON, as Groq JSON mode requires', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    await parseCv(CV_TEXT);
    assert.match(sentText(calls.calls[0]), /JSON/);
  });

  it('returns the profile the AI extracted', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const profile = await parseCv(CV_TEXT);
    assert.deepEqual(profile, GOOD_ANSWER);
  });

  it('sends at most 20 000 characters of a very long CV to the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    // 'START ' + 6 000 × 'word ' + ' THE-END' is about 30 000 characters.
    const longText = 'START ' + 'word '.repeat(6000) + ' THE-END';
    await parseCv(longText);

    const sent = sentText(calls.calls[0]);
    assert.ok(sent.includes('START'), 'the beginning of the CV is sent');
    assert.ok(!sent.includes('THE-END'), 'the end of a long CV is cut off');
    const wordsSent = sent.split('word').length - 1;
    assert.ok('START '.length + wordsSent * 'word '.length <= MAX_CHARS + 'word '.length);
  });

  it('turns nulls into empty text and empty lists', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const profile = await parseCv(CV_TEXT);
    assert.equal(profile.name, '');
    assert.equal(profile.contact.location, '');
    assert.equal(profile.education[0].degree, '');
    assert.deepEqual(profile.experience, []);
  });

  it('turns numbers into text', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const profile = await parseCv(CV_TEXT);
    assert.equal(profile.contact.phone, '923000000000');
    assert.equal(profile.education[0].startDate, '2022');
    assert.equal(profile.education[0].endDate, '2026');
    assert.equal(profile.education[0].grade, '3.6');
  });

  it('fills in a section the AI left out', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const profile = await parseCv(CV_TEXT);
    assert.deepEqual(profile.projects, []);
    assert.equal(profile.contact.website, '');
  });

  it('trims a list that is too long instead of failing', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const profile = await parseCv(CV_TEXT);
    assert.equal(profile.skills.length, 100);
  });

  it('trims text that is too long instead of failing', async (t) => {
    fakeAi(t, { ...GOOD_ANSWER, name: 'A'.repeat(500) });
    const profile = await parseCv(CV_TEXT);
    assert.equal(profile.name.length, 120);
  });

  it('throws an AI error with status 502 when the answer is not a profile at all', async (t) => {
    fakeAi(t, 'Sorry, I cannot help with that.');
    await assert.rejects(parseCv(CV_TEXT), (err) => {
      assert.equal(err.status, 502);
      assert.equal(err.expose, true);
      return true;
    });
  });
});
