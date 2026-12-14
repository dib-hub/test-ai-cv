---
name: vercel-deploy-checklist
description: Deploy the AI CV Parser to Vercel with MongoDB Atlas (stage v5-deployed) and verify production. Use when preparing, running or debugging the Vercel + Atlas deployment, or when the user says "deploy", "go live" or "production".
---

# Vercel + Atlas deployment checklist

Work through these in order, ticking each off out loud — this is shown live. Never display secret values; the user types them into dashboards themselves.

## 1. Repo is deploy-ready

- [ ] `api/index.js` is the only file in `api/` and just `export default app` (no `listen`).
- [ ] `vercel.json`: build the client, serve `client/dist`, rewrite `/api/(.*)` → `/api`, and every other path → `/index.html` (SPA routing).
- [ ] Root `package.json` holds all server deps (Vercel installs them for the function); `unpdf` imported lazily; no `pdf-parse`, no native modules.
- [ ] Mongo connection is cached across invocations (`server/db.js`); no `mongodb-memory-server` import on the production path (dev-only, in `server/dev.js`).
- [ ] Uploads use memory storage, 2 MB limit (under Vercel's ~4.5 MB body cap).
- [ ] Cookie `secure: true` when `NODE_ENV === 'production'`.
- [ ] Private pages `noindex`; landing page has title + description meta.
- [ ] `npm test` and `npm run build` pass; working tree clean; latest stage tag pushed to GitHub.

## 2. MongoDB Atlas (user does this in the browser)

- [ ] Free cluster created; database user with a strong password.
- [ ] Network Access allows `0.0.0.0/0` (Vercel has no fixed IPs).
- [ ] Connection string copied (with a database name, e.g. `/cvparser`).

## 3. Vercel project (user does this in the browser)

- [ ] Import the GitHub repo; framework preset "Other" (`vercel.json` drives it).
- [ ] Environment variables (Production + Preview): `MONGODB_URI`, `GROQ_API_KEY`, `GROQ_MODEL`, `JWT_SECRET` — exactly these four.
- [ ] Check the current Groq model list before setting `GROQ_MODEL`.
- [ ] Deploy.

## 4. Smoke test production

- [ ] `GET https://<app>.vercel.app/api/health` → 200.
- [ ] Register → login → `/api/auth/me` works (cookie set over HTTPS).
- [ ] Upload a sample CV from `samples/` → parse → review → save.
- [ ] Run ATS analysis; tailor against a sample job description; print to PDF.
- [ ] A scanned/image PDF shows "Please upload a text-based PDF or DOCX".
- [ ] A second account cannot see the first account's CVs.
- [ ] Refreshing a deep link (e.g. `/versions/123`) doesn't 404.

## 5. If it fails

- Function crashes on start → check Vercel function logs for a missing module (file tracing) or a missing env var.
- `MongooseServerSelectionError` → Atlas network access / wrong URI.
- 401 after login → cookie `secure`/`sameSite` or the client not sending `credentials: 'include'`.
- Groq 400 "model decommissioned" → update `GROQ_MODEL` in Vercel and redeploy.

Then run the `stage-checkpoint` skill for tag `v5-deployed`.
