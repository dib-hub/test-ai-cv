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
npm run dev   # API on http://localhost:3001, client via Vite
npm test      # backend tests (node --test)
```

## Stage tags

Jump to any checkpoint with `git checkout <tag>`:

- `v0-scaffold` — repo, Vite client, Express API, Vercel config
- `v1-auth` — signup, login, JWT, protected routes, profile CRUD
- `v2-upload` — upload + text extraction + Groq parse + review screen
- `v3-ats` — hybrid ATS analysis + suggestions
- `v4-tailor` — job-specific CV versions
- `v5-deployed` — production on Vercel
