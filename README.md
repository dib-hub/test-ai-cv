# AI CV Parser

Upload a CV, parse it with AI, get a hybrid ATS score with improvement suggestions, and create
job-specific CV versions. Built live for DibHub's student webinar.

## Stack

- Frontend: React + Vite (`client/`)
- Backend: Express 5 on Node 22+ (`server/`), served on Vercel via `api/index.js`
- Database: MongoDB Atlas (Mongoose)
- AI: Groq API
- Validation: zod

## Setup

```bash
npm install && npm --prefix client install
cp .env.example .env   # optional: without MONGODB_URI an in-memory MongoDB is used
```

## Run

```bash
npm run dev       # API on http://localhost:3001, client via Vite
npm test          # backend tests (node --test)
npm run samples   # rebuild the fictional sample CVs in samples/ (PDF + DOCX + scanned.pdf)
npm run smoke     # end-to-end smoke test against a running API (default http://localhost:3001)
```

Without `GROQ_API_KEY`/`GROQ_MODEL` the smoke test reports the AI steps as "skipped (AI not configured)".

## Deploy

Vercel (frontend + `api/index.js`) with MongoDB Atlas. Step-by-step guide, troubleshooting table and
a pre-webinar checklist: [docs/DEPLOY.md](docs/DEPLOY.md). After deploying:

```bash
npm run smoke -- https://<app>.vercel.app
```

Production limits: 20 AI requests per user per 10 minutes, 10 failed logins per email per 15 minutes,
20 saved CV versions per user, 2 MB uploads.

## Stage tags

Jump to any checkpoint with `git checkout <tag>`:

| Tag           | What it adds                                                          |
| ------------- | --------------------------------------------------------------------- |
| `v0-scaffold` | Repo, Vite client, Express API, Vercel config                         |
| `v1-auth`     | Signup, login, JWT cookie, protected routes, profile CRUD             |
| `v2-upload`   | Upload + text extraction + Groq parse + review screen                 |
| `v3-ats`      | Hybrid ATS analysis + guarded suggestions                             |
| `v4-tailor`   | Job-specific CV versions with base vs tailored scores                 |
| `v5-deployed` | PDF export, polish, AI rate limits, deploy kit — production on Vercel |
