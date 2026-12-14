// Smoke test: walks through the whole app against a running server, one request at a time.
//
//   npm run smoke                                   # local API on http://localhost:3001
//   npm run smoke -- https://your-app.vercel.app    # production
//
// Creates a throwaway account (smoke+<timestamp>@example.com) with a fictional profile.
// Prints ✓ / ✗ per step with timings and exits with code 1 if anything failed.
// Never prints cookies, passwords or secrets.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUEST_TIMEOUT_MS = 70_000; // AI steps can take 20-40 s; Vercel stops functions at 60 s
const SAMPLE_PDF = path.resolve(import.meta.dirname, '..', 'samples', 'average.pdf');

// A fictional profile (never use real CVs).
const PROFILE = {
  name: 'Smoke Test',
  contact: { email: 'smoke@example.com', location: 'Lahore, Pakistan' },
  education: [{ institution: 'Example University', degree: 'BS', field: 'Computer Science' }],
  skills: ['JavaScript', 'React', 'HTML', 'CSS', 'Git'],
  experience: [
    {
      company: 'Example Labs',
      title: 'Frontend Intern',
      startDate: 'Jun 2026',
      endDate: 'Aug 2026',
      bullets: ['Built 5 React components for the dashboard', 'Fixed layout bugs in CSS'],
    },
  ],
  projects: [{ name: 'Weather App', description: 'React app using a public API', tech: ['React'] }],
};

const JOB_DESCRIPTION =
  'We are hiring a Frontend Intern. Required: React, JavaScript, TypeScript, HTML, CSS and Git. ' +
  'Nice to have: Tailwind CSS, testing with Jest, and REST APIs.';

// --- Cookie jar (pure helpers, exported for tests) ----------------------------

// Finds the login token in a list of Set-Cookie headers.
// Returns the token string, '' when the server cleared it (logout), or null when it wasn't mentioned.
export function readTokenCookie(setCookieHeaders) {
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eq = pair.indexOf('=');
    if (eq === -1 || pair.slice(0, eq).trim() !== 'token') continue;
    return decodeURIComponent(pair.slice(eq + 1).trim());
  }
  return null;
}

// The Cookie header to send for a token ('' / null → no header).
export function cookieHeader(token) {
  return token ? `token=${encodeURIComponent(token)}` : undefined;
}

// --- HTTP ---------------------------------------------------------------------

class StepError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// One API client per run: remembers the login cookie like a browser would.
function createClient(baseUrl) {
  let token = null;

  return async function call(method, url, { json, form, expect = [200] } = {}) {
    const headers = {};
    const cookie = cookieHeader(token);
    if (cookie) headers.Cookie = cookie;

    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form) {
      body = form; // fetch sets the multipart Content-Type (with boundary) itself
    }

    const res = await fetch(`${baseUrl}${url}`, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const newToken = readTokenCookie(res.headers.getSetCookie());
    if (newToken !== null) token = newToken;

    const data = await res.json().catch(() => null);
    if (!expect.includes(res.status)) {
      // Only the API's own { error } message: safe to print.
      throw new StepError(`${res.status} ${data?.error ?? res.statusText}`, res.status);
    }
    return data;
  };
}

// --- Steps --------------------------------------------------------------------

// Each step returns an optional note. Returning SKIP marks it skipped instead of passed.
const SKIP = Symbol('skip');
const AI_OFF = 'skipped (AI not configured)';

// AI steps: a 503 means GROQ_API_KEY / GROQ_MODEL aren't set (e.g. local server without .env).
async function aiStep(run) {
  try {
    return await run();
  } catch (err) {
    if (err.status === 503) return { [SKIP]: AI_OFF };
    throw err;
  }
}

function buildSteps(call) {
  const email = `smoke+${Date.now()}@example.com`;
  const password = `Smoke-${Math.random().toString(36).slice(2)}-pw`;
  let versionId = null;

  const needsVersion = (run) => () =>
    versionId ? run() : { [SKIP]: 'skipped (no version: tailoring was skipped)' };

  return [
    [
      'health',
      async () => {
        const data = await call('GET', '/api/health');
        if (data?.ok !== true) throw new Error('ok is not true');
        return `db: ${data.db}`;
      },
    ],
    [
      'register',
      () => call('POST', '/api/auth/register', { json: { email, password }, expect: [201] }),
    ],
    ['login', () => call('POST', '/api/auth/login', { json: { email, password } })],
    [
      'me',
      async () => {
        const data = await call('GET', '/api/auth/me');
        if (data?.user?.email !== email) throw new Error('wrong user returned');
      },
    ],
    ['profile PUT', () => call('PUT', '/api/profile', { json: PROFILE })],
    [
      'profile GET',
      async () => {
        const data = await call('GET', '/api/profile');
        if (data?.profile?.name !== PROFILE.name) throw new Error('saved profile not returned');
      },
    ],
    [
      'parse samples/average.pdf',
      () =>
        aiStep(async () => {
          const form = new FormData();
          const pdf = new Blob([fs.readFileSync(SAMPLE_PDF)], { type: 'application/pdf' });
          form.append('file', pdf, 'average.pdf');
          const data = await call('POST', '/api/cv/parse', { form });
          return `${data.meta.characters} characters, name: ${data.profile.name || '(none)'}`;
        }),
    ],
    [
      'analyze',
      () =>
        aiStep(async () => {
          const json = { targetRole: 'frontend', jobDescription: JOB_DESCRIPTION };
          const data = await call('POST', '/api/cv/analyze', { json });
          // Without the AI, analyze still answers with a code-only score.
          return data.aiError
            ? `score ${data.score} (code only: ${data.aiError})`
            : `score ${data.score}`;
        }),
    ],
    [
      'tailor',
      () =>
        aiStep(async () => {
          const json = { targetRole: 'Frontend Intern', jobDescription: JOB_DESCRIPTION };
          const data = await call('POST', '/api/cv/tailor', { json, expect: [201] });
          versionId = data.version.id;
          return `score ${data.version.baseScore} → ${data.version.atsScore}`;
        }),
    ],
    ['version GET', needsVersion(() => call('GET', `/api/cv/versions/${versionId}`))],
    [
      'version PATCH title',
      needsVersion(() =>
        call('PATCH', `/api/cv/versions/${versionId}`, { json: { title: 'Smoke test version' } }),
      ),
    ],
    ['version DELETE', needsVersion(() => call('DELETE', `/api/cv/versions/${versionId}`))],
    ['profile DELETE (clean up)', () => call('DELETE', '/api/profile')],
    ['logout', () => call('POST', '/api/auth/logout')],
    ['me after logout → 401', () => call('GET', '/api/auth/me', { expect: [401] })],
  ];
}

// --- Runner -------------------------------------------------------------------

async function main() {
  const baseUrl = (process.argv[2] ?? 'http://localhost:3001').replace(/\/+$/, '');
  console.log(`Smoke test against ${baseUrl}\n`);

  const steps = buildSteps(createClient(baseUrl));
  const counts = { passed: 0, skipped: 0, failed: 0 };

  for (const [index, [name, run]] of steps.entries()) {
    const started = performance.now();
    let line;
    try {
      const result = await run();
      const ms = Math.round(performance.now() - started);
      if (result?.[SKIP]) {
        counts.skipped += 1;
        line = `- ${name}  ${ms} ms  ${result[SKIP]}`;
      } else {
        counts.passed += 1;
        const note = typeof result === 'string' ? `  ${result}` : '';
        line = `✓ ${name}  ${ms} ms${note}`;
      }
      console.log(line);
    } catch (err) {
      const ms = Math.round(performance.now() - started);
      counts.failed += 1;
      // fetch hides the real reason (e.g. ECONNREFUSED = server not running) in err.cause.
      const reason =
        err.name === 'TimeoutError'
          ? 'timed out'
          : [err.message, err.cause?.code].filter(Boolean).join(' — ');
      console.log(`✗ ${name}  ${ms} ms  ${reason}`);
      // Later steps depend on earlier ones (login, profile…), so stop at the first failure.
      const notRun = steps.length - index - 1;
      if (notRun > 0) console.log(`  (${notRun} remaining steps not run)`);
      break;
    }
  }

  console.log(`\n${counts.passed} passed, ${counts.skipped} skipped, ${counts.failed} failed`);
  process.exitCode = counts.failed > 0 ? 1 : 0;
}

// Run only when started as a script (tests import the helpers above without running anything).
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    // e.g. the server isn't running: fetch fails before any step could report it.
    console.error(`✗ smoke test crashed: ${err.message}`);
    process.exitCode = 1;
  });
}
