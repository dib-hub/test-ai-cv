import { useTestDb } from './helpers.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { AiError } from '../lib/groq.js';
import { Profile } from '../models/Profile.js';
import { registerAgent } from './authHelpers.js';
import { fakeAi, sentText, GOOD_ANSWER, MESSY_ANSWER } from './fakeAi.js';
import {
  DISTINCTIVE_PHRASE,
  PDF_MIME,
  DOCX_MIME,
  textPdf,
  imageOnlyPdf,
  cvDocx,
  fakePdf,
  fakeDocx,
  oversizedPdf,
  corruptPdf,
  manyPagesPdf,
  longTextPdf,
  hugeUnzippedDocx,
  FILLER_WORD,
} from './fixtures.js';

useTestDb();

const PARSE_URL = '/api/cv/parse';
const PROFILE_KEYS = ['contact', 'education', 'experience', 'name', 'projects', 'skills'];
const CONTACT_KEYS = ['email', 'github', 'linkedin', 'location', 'phone', 'website'];

// Dummy AI settings, so the code thinks the AI is configured.
// The real Groq API is never called: every test below fakes `ai.askJson`
// (except the "not configured" test, which removes the key on purpose).
let savedEnv;
beforeEach(() => {
  savedEnv = { key: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL };
  process.env.GROQ_API_KEY = 'test-key-not-real';
  process.env.GROQ_MODEL = 'test-model';
});
afterEach(() => {
  restoreEnv('GROQ_API_KEY', savedEnv.key);
  restoreEnv('GROQ_MODEL', savedEnv.model);
});

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

// Logs in a fresh user and uploads `buffer` as the `file` field.
async function upload(buffer, filename, contentType) {
  const { agent } = await registerAgent('ayesha@example.com');
  return agent.post(PARSE_URL).attach('file', buffer, { filename, contentType });
}

describe('POST /api/cv/parse — who and what is allowed', () => {
  it('returns 401 when nobody is logged in, without asking the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await request(app)
      .post(PARSE_URL)
      .attach('file', await textPdf(), { filename: 'cv.pdf', contentType: PDF_MIME });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Please log in');
    assert.equal(calls.callCount(), 0);
  });

  it('asks the user to choose a file when none was sent', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const { agent } = await registerAgent('ayesha@example.com');
    const res = await agent.post(PARSE_URL).field('note', 'no file here');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please choose a PDF or DOCX file');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a .txt file', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(
      Buffer.from('Ayesha Khan, frontend developer'),
      'cv.txt',
      'text/plain',
    );
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Only PDF and DOCX files are supported');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a .pdf file whose bytes are not really a PDF', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(fakePdf(), 'cv.pdf', PDF_MIME);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Only PDF and DOCX files are supported');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a .docx file whose bytes are not really a DOCX', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(fakeDocx(), 'cv.docx', DOCX_MIME);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Only PDF and DOCX files are supported');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a file larger than 2 MB with 413', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(oversizedPdf(), 'big.pdf', PDF_MIME);
    assert.equal(res.status, 413);
    assert.equal(res.body.error, 'File is too large (max 2 MB)');
    assert.equal(calls.callCount(), 0);
  });

  it('asks for a text-based file when the PDF is only an image, without asking the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(await imageOnlyPdf(), 'scanned.pdf', PDF_MIME);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please upload a text-based PDF or DOCX');
    assert.equal(calls.callCount(), 0);
  });
});

describe('POST /api/cv/parse — reading a CV', () => {
  it('parses a text PDF and returns the profile with file details', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(res.body).sort(), ['meta', 'profile']);
    assert.equal(res.body.meta.fileName, 'ayesha-cv.pdf');
    assert.equal(res.body.meta.fileType, 'pdf');
    assert.ok(res.body.meta.characters > 0, 'meta.characters should be above 0');
  });

  it('sends the text extracted from the PDF to the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(calls.callCount(), 1);
    assert.ok(sentText(calls.calls[0]).includes(DISTINCTIVE_PHRASE));
  });

  it('parses a DOCX and returns the profile with file details', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await cvDocx(), 'ayesha-cv.docx', DOCX_MIME);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.fileName, 'ayesha-cv.docx');
    assert.equal(res.body.meta.fileType, 'docx');
    assert.ok(res.body.meta.characters > 0, 'meta.characters should be above 0');
  });

  it('sends the text extracted from the DOCX to the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    await upload(await cvDocx(), 'ayesha-cv.docx', DOCX_MIME);
    assert.equal(calls.callCount(), 1);
    assert.ok(sentText(calls.calls[0]).includes(DISTINCTIVE_PHRASE));
  });

  it('accepts a PDF sent as application/octet-stream when the bytes are a real PDF', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', 'application/octet-stream');
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.fileType, 'pdf');
  });

  it('returns exactly the v1 profile shape, with no id or timestamps', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.deepEqual(Object.keys(res.body.profile).sort(), PROFILE_KEYS);
    assert.deepEqual(Object.keys(res.body.profile.contact).sort(), CONTACT_KEYS);
    assert.deepEqual(res.body.profile, GOOD_ANSWER);
  });

  it('does not save anything to the database', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 200);
    assert.equal(await Profile.countDocuments(), 0);
  });
});

describe('POST /api/cv/parse — tidying up the AI answer', () => {
  it('turns nulls, numbers and a missing section into clean defaults', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 200);
    const { profile } = res.body;
    assert.equal(profile.name, '');
    assert.equal(profile.contact.location, '');
    assert.equal(profile.contact.github, '');
    assert.equal(profile.contact.phone, '923000000000');
    assert.equal(profile.education[0].degree, '');
    assert.equal(profile.education[0].startDate, '2022');
    assert.equal(profile.education[0].grade, '3.6');
    assert.deepEqual(profile.experience, []);
    assert.deepEqual(profile.projects, []);
  });

  it('keeps at most 100 skills when the AI returns 150', async (t) => {
    fakeAi(t, MESSY_ANSWER);
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.skills.length, 100);
    assert.equal(res.body.profile.skills[0], 'Skill 1');
  });
});

describe('POST /api/cv/parse — when the AI has problems', () => {
  it('passes on the friendly "busy" message when the AI is rate limited', async (t) => {
    fakeAi(t, () => {
      throw new AiError('The AI is busy right now — please retry in a few seconds.', 429);
    });
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 429);
    assert.equal(res.body.error, 'The AI is busy right now — please retry in a few seconds.');
  });

  it('returns 502 with a friendly message when the AI answer is garbage', async (t) => {
    fakeAi(t, 'Sorry, I cannot help with that.');
    t.mock.method(console, 'error', () => {}); // 5xx errors are logged on purpose
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 502);
    assert.deepEqual(Object.keys(res.body), ['error']);
    assert.match(res.body.error, /AI/);
    assert.doesNotMatch(res.body.error, /\n\s+at /, 'no stack trace in the message');
  });

  it('says the AI is not configured when GROQ_API_KEY is missing', async (t) => {
    delete process.env.GROQ_API_KEY;
    // No fake here: the real helper must refuse before any network call.
    t.mock.method(console, 'error', () => {}); // 5xx errors are logged on purpose
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 503);
    assert.equal(res.body.error, 'AI is not configured on this server');
  });

  it('says the AI is not configured when GROQ_MODEL is missing', async (t) => {
    delete process.env.GROQ_MODEL;
    t.mock.method(console, 'error', () => {}); // 5xx errors are logged on purpose
    const res = await upload(await textPdf(), 'ayesha-cv.pdf', PDF_MIME);
    assert.equal(res.status, 503);
    assert.equal(res.body.error, 'AI is not configured on this server');
  });
});

describe('POST /api/cv/parse — broken and oversized uploads', () => {
  it('says it could not read a file that starts like a PDF but is corrupt', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(corruptPdf(), 'broken.pdf', PDF_MIME);
    assert.equal(res.status, 400);
    assert.equal(
      res.body.error,
      "We couldn't read this file. Please upload a text-based PDF or DOCX",
    );
    assert.equal(calls.callCount(), 0);
  });

  it('asks for a PDF or DOCX when the file is sent under the wrong field name', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const { agent } = await registerAgent('ayesha@example.com');
    const res = await agent
      .post(PARSE_URL)
      .attach('cv', await textPdf(), { filename: 'cv.pdf', contentType: PDF_MIME });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Please choose a PDF or DOCX file');
    assert.equal(calls.callCount(), 0);
  });

  it('answers a cut-off multipart body with a friendly 400, not a server error', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    t.mock.method(console, 'error', () => {}); // keep the output clean if it wrongly 500s
    const { agent } = await registerAgent('ayesha@example.com');
    const res = await agent
      .post(PARSE_URL)
      .set('Content-Type', 'multipart/form-data; boundary=xyz')
      .send(
        '--xyz\r\nContent-Disposition: form-data; name="file"; filename="a.pdf"\r\n\r\n%PDF-1.4 trunc',
      );
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Upload failed. Please try again');
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a small DOCX that unzips to more than 10 MB, without asking the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const docx = await hugeUnzippedDocx();
    assert.ok(
      docx.length < 2 * 1024 * 1024,
      `fixture should upload under 2 MB, got ${docx.length}`,
    );
    const res = await upload(docx, 'huge.docx', DOCX_MIME);
    assert.equal(res.status, 400);
    assert.equal(
      res.body.error,
      "We couldn't read this file. Please upload a text-based PDF or DOCX",
    );
    assert.equal(calls.callCount(), 0);
  });

  it('rejects a PDF with more than 10 pages, without asking the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(await manyPagesPdf(11), 'long.pdf', PDF_MIME);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Your CV is too long (max 10 pages)');
    assert.equal(calls.callCount(), 0);
  });

  it('accepts a PDF with exactly 10 pages', async (t) => {
    fakeAi(t, GOOD_ANSWER);
    const res = await upload(await manyPagesPdf(10), 'ten-pages.pdf', PDF_MIME);
    assert.equal(res.status, 200);
  });

  it('sends at most 20 000 characters of CV text to the AI', async (t) => {
    const calls = fakeAi(t, GOOD_ANSWER);
    const res = await upload(await longTextPdf(), 'wordy.pdf', PDF_MIME);
    assert.equal(res.status, 200);
    assert.equal(calls.callCount(), 1);
    // The user prompt is "CV text:" followed by the CV itself.
    const cvText = calls.calls[0].arguments[0].user.replace(/^CV text:\s*/, '');
    assert.ok(cvText.includes(FILLER_WORD), 'the PDF text should reach the AI');
    assert.ok(cvText.length > 10_000, `expected lots of text, got ${cvText.length}`);
    assert.ok(cvText.length <= 20_000, `expected at most 20 000 characters, got ${cvText.length}`);
  });
});
