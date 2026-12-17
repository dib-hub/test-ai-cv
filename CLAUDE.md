# CLAUDE.md — AI CV Parser (DibHub Webinar 1)

## Context

Live-build project for DibHub's first student webinar (15 Dec, 7:00 PM PKT).
Product: an AI CV Parser — upload a CV → parse → ATS analysis → AI improvements → job-specific CV versions.
Audience: university students. Code must be clean, readable and easy to explain on screen.

## Stack

- Frontend: React + Vite (`client/`)
- Backend: Express 5 on Node in `server/`; `api/index.js` is the only Vercel function and just exports the app (every file in `api/` becomes a function, so nothing else goes there)
- Database: MongoDB Atlas (Mongoose)
- AI: Groq API (the ONLY AI provider; no other AI APIs)
- Hosting: Vercel (single project, frontend + api), deployed from GitHub
- Text extraction: `unpdf` (PDF; serverless pdf.js build, loaded lazily) and `mammoth` (DOCX), both local libraries with no API. Not `pdf-parse`: its pdfjs-dist needs native `@napi-rs/canvas`, which Vercel's file tracing misses, so the whole function crashed on startup.
- Validation: `zod`
- Auth: `bcryptjs` (pure-JS bcrypt, no native build on Vercel) + JWT in httpOnly, SameSite=Lax cookie (7 days). Change-password only; email reset is homework.
- Local dev without `MONGODB_URI` falls back to `mongodb-memory-server` (see `server/dev.js`); data persists in `.data/mongo` (gitignored) across `--watch` restarts — delete that folder to reset. Without `JWT_SECRET`, development uses a fixed dev-only secret so logins survive restarts too.

## Environment variables (only these)

```
MONGODB_URI=
GROQ_API_KEY=
GROQ_MODEL=        # keep model name configurable; Groq deprecates models
JWT_SECRET=
```

Never print, log or commit secrets. Never open .env on screen.

## Data models

```js
User      { email, passwordHash, tokenVersion, role ('user' | 'admin'), createdAt }
Profile   { userId, name, contact, education[], skills[], experience[], projects[] }
CvVersion { userId, title, targetRole, jobDescription, content, atsScore, baseScore, breakdown, addedSkills[], scoreNote, suggestions[], createdAt }
```

Every query must be scoped to the authenticated `userId`.

Only exception: the read-only admin portal (`server/routes/admin.js`, mounted behind
`requireAuth` + `requireAdmin`), which lists every user, profile and CV version.
The role is read from the database on each request and can't be set through the API:
grant it with `npm run make-admin -- <email>` (revoke with `--remove`). It targets
`MONGODB_URI` when set (Atlas), otherwise the local `.data/mongo` (stop `npm run dev` first).

## Vercel constraints

- No persistent disk: use `multer.memoryStorage()`; store parsed data, not files.
- Request body limit ~4.5 MB: enforce a 2 MB upload limit; accept only PDF and DOCX (check MIME + extension).
- Atlas network access must allow `0.0.0.0/0`.
- Private CV pages must not be indexed (noindex); only the landing page is public/SEO.

## Parsing pipeline

PDF/DOCX → extract text → if text is empty, return "Please upload a text-based PDF or DOCX" (scanned PDFs not supported) → Groq JSON mode (temperature 0.2) → zod validate → return to frontend review screen → user confirms → save.

## ATS scoring — HYBRID (important)

The LLM must NOT invent the final score. Compute it in `server/lib/ats.js`:

- 50% keyword coverage (job-description keywords found in CV) — deterministic code
- 20% section completeness (contact, skills, education, experience, projects) — deterministic code
- 30% AI quality rating (Groq returns 0–10)
  Return `{ score, breakdown, missingKeywords, suggestions }`.
  Teaching line: "AI gives judgement, code gives consistency."
- Keyword coverage uses the skill dictionary in `server/lib/skills.js` (deterministic regex matching, offsets returned for highlighting). Tests: `npm test`.
- If the AI is unavailable, the score is scaled from the code-based parts and `aiError` explains why.
- Hallucination guard (`checkSuggestions` in `server/lib/analyzeCv.js`): rewrites mentioning a technical skill not in the profile are blocked; soft skills are ignored (they're ordinary words). Rewrites must use [placeholders] instead of inventing details; the UI blocks Accept until they're filled.
- Current model: `openai/gpt-oss-120b` (llama-3.3-70b is no longer offered on Groq). Re-check available models before the webinar.

## AI safety rules

- Groq calls happen server-side only.
- Always request JSON (`response_format: { type: "json_object" }`) and validate with zod; handle parse failures gracefully.
- ATS suggestions may ONLY rephrase or reorder existing content (hallucination guard stays on there).
- Tailored CVs are the exception (owner's decision, Dec 2026): see "Tailored CVs" below.
- Handle Groq 429 (rate limit) with a friendly "busy, retry in a few seconds" message.

## Tailored CVs (v4)

- Owner's decision (Dec 2026): tailoring matches the job description as closely as possible. The AI covers
  every required and nice-to-have skill, both in the skills list and woven into experience bullets
  (rewritten or new, up to 8 per job), even if the original CV didn't show it. No hallucination guard here.
- The AI also retitles each job to match the target role (keeping seniority).
- `server/lib/tailorCv.js`: `buildTailoredCv` still copies facts (name, contact, employers, dates,
  education) from the profile, and returns `addedSkills` (skills in the tailored CV that the profile didn't show).
  The version page lists them under "Added for this job" so the user can review them before applying.
- Each version stores `atsScore` (tailored) and `baseScore` (untailored profile, same job) for comparison.
- PDF export = `window.print()` + print CSS on the single-column `CvPreview`.

## Build plan & git checkpoints

Tag each stage so the live demo can recover with `git checkout <tag>`:

- `v0-scaffold` — repo, Vite client, Express api, Vercel config
- `v1-auth` — signup, login, JWT, protected routes, profile CRUD (PRE-BUILT before webinar)
- `v2-upload` — upload + extract + Groq parse + review screen (LIVE)
- `v3-ats` — hybrid ATS analysis + suggestions (LIVE)
- `v4-tailor` — job-specific CV versions (LIVE)
- `v5-deployed` — production on Vercel (LIVE)

## Coding conventions

- Small, well-named files; one route group per file (`server/routes/auth.js`, `cv.js`, `profile.js`).
- Async/await with a central error handler; consistent `{ error: message }` responses.
- Readable over clever — this code is shown to students.
- Prefer plan-first: outline the change, then implement.

## Sample data

Use 3 fictional sample CVs (weak / average / strong) in `samples/`. Never use real personal CVs.
Demo persona: "Ayesha", final-year CS student applying for a frontend internship.
