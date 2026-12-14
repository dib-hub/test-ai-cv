# Deploying the AI CV Parser (stage `v5-deployed`)

GitHub → MongoDB Atlas → Vercel, then a smoke test. Takes about 15 minutes.
You type every secret into a dashboard yourself: **never show `.env` or a secret value on screen.**

What you need: a GitHub account, a MongoDB Atlas account, a Vercel account (sign in with GitHub),
and a Groq API key from <https://console.groq.com/keys>.

---

## 0. Before you start (local checks)

```bash
npm test                 # all tests pass
npm run build            # the client builds
git status               # working tree is clean (and no .env listed!)
git tag -l 'v*'          # v0-scaffold … v4-tailor (+ v5-deployed once tagged)
```

## 1. Push the code to GitHub

1. Create an **empty** repository on <https://github.com/new> (no README, no .gitignore, no licence).
   Private or public both work.
2. Connect it and push the code and all stage tags (replace `<you>` and `<repo>`):

   ```bash
   git remote add origin https://github.com/<you>/<repo>.git
   git branch -M main
   git push -u origin main
   git push origin --tags
   ```

3. On GitHub, check that `.env` is **not** in the file list. (`.gitignore` excludes it.)

## 2. MongoDB Atlas (database)

1. <https://cloud.mongodb.com> → **Create** a cluster → choose the free **M0** tier → pick a region close
   to your Vercel region (e.g. AWS Frankfurt or Mumbai) → Create.
2. **Database Access** → Add New Database User → authentication: Password → username `cvparser`
   → click **Autogenerate Secure Password** and copy it somewhere safe → role "Read and write to any
   database" → Add User.
3. **Network Access** → Add IP Address → **Allow Access from Anywhere** (`0.0.0.0/0`) → Confirm.
   Vercel has no fixed IP addresses, so this is required; the database password protects it.
4. **Database** → Connect → Drivers → copy the connection string. It looks like:

   ```
   mongodb+srv://cvparser:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
   ```

5. Put in the password and add the database name **`/cvparser`** right after `.mongodb.net`:

   ```
   mongodb+srv://cvparser:<password>@cluster0.xxxxx.mongodb.net/cvparser?retryWrites=true&w=majority&appName=Cluster0
   ```

   If the password contains `@ : / ? # [ ]` or `%`, URL-encode it (or regenerate one without them).
   Without `/cvparser` everything lands in a database called `test`, which works but is confusing.

## 3. Vercel project

1. <https://vercel.com/new> → **Import** your GitHub repository.
2. **Framework Preset: Other.** Leave Build Command, Output Directory and Root Directory as they are —
   `vercel.json` sets them (`npm run build`, `client/dist`).
3. Open **Environment Variables** and add exactly these four (Production and Preview):

   | Name           | Value                                             |
   | -------------- | ------------------------------------------------- |
   | `MONGODB_URI`  | the Atlas string from step 2.5 (with `/cvparser`) |
   | `GROQ_API_KEY` | your key from <https://console.groq.com/keys>     |
   | `GROQ_MODEL`   | `openai/gpt-oss-120b`                             |
   | `JWT_SECRET`   | a long random string (command below)              |
   - **Check the model first:** open <https://console.groq.com/docs/models> and confirm
     `openai/gpt-oss-120b` is still listed (Groq retires models). If not, pick a current production model
     that supports JSON mode.
   - Generate `JWT_SECRET` in a terminal that is **not** on the projector:

     ```bash
     node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
     ```

   - Do not add `NODE_ENV`: Vercel sets it to `production` itself (that turns on `secure` cookies and
     hides internal error messages).

4. Click **Deploy** and wait for "Congratulations". Note your URL, e.g. `https://<app>.vercel.app`.

> Changed an environment variable later? It only applies to **new** deployments:
> Deployments → ⋯ on the latest one → **Redeploy**.

## 4. Smoke test production

1. Quick check in the browser: `https://<app>.vercel.app/api/health` →
   `{"ok":true,"db":"disconnected"}` or `"connected"`.
   (`disconnected` is normal on a fresh instance: health never touches the database; the first real
   request connects.)
2. Run the full smoke test from your laptop:

   ```bash
   npm run smoke -- https://<app>.vercel.app
   ```

   It registers a throwaway `smoke+<timestamp>@example.com` account, then checks me, profile,
   parse (samples/average.pdf), analyze, tailor, version read/rename/delete and logout.
   Every line must be ✓ and the exit code 0. Against production nothing may say
   "skipped (AI not configured)" — if it does, `GROQ_API_KEY`/`GROQ_MODEL` are missing.
   Each run uses 3 of that account's 20 AI requests per 10 minutes, so it never hits the limit.

3. By hand in the browser (what the audience sees):
   - Register "Ayesha" → upload `samples/average.pdf` → review → save.
   - ATS analysis → tailor against a job description → **Download PDF**.
   - Upload `samples/scanned.pdf` → "Please upload a text-based PDF or DOCX".
   - Open a second (private) window, register another account: it cannot see Ayesha's CVs.
   - Refresh on a deep link such as `/versions/<id>` → the page loads (no 404).

## 5. Troubleshooting

| Symptom                                                                     | Likely cause                                      | Fix                                                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Every `/api` call fails, function log shows `Cannot find module …`          | File tracing missed a module                      | Check the module is in root `package.json` `dependencies` (not devDependencies), redeploy    |
| `/api/*` → 500, log says `MONGODB_URI is not set` / `JWT_SECRET is not set` | Env var missing or added after the deploy         | Add it in Settings → Environment Variables, then Redeploy                                    |
| Requests hang ~10 s then 500, log shows `MongooseServerSelectionError`      | Atlas Network Access, or wrong URI/password       | Allow `0.0.0.0/0`; re-copy the URI; URL-encode special characters in the password            |
| Log shows `bad auth : authentication failed`                                | Wrong DB user or password in `MONGODB_URI`        | Reset the user's password in Atlas → Database Access, update the env var, Redeploy           |
| Login succeeds but the next page says "Please log in" (401)                 | Cookie not stored/sent                            | Use the `https://` URL; the client must send `credentials: 'include'`                        |
| Upload/analyze/tailor → "AI is not configured on this server" (503)         | `GROQ_API_KEY` or `GROQ_MODEL` missing            | Add both, Redeploy                                                                           |
| "The AI service is unavailable" (502); Groq says model decommissioned       | `GROQ_MODEL` retired by Groq                      | Pick a current model at console.groq.com/docs/models, update `GROQ_MODEL`, Redeploy          |
| "The AI is busy right now" (429)                                            | Groq's own rate limit (free tier)                 | Wait a few seconds and retry                                                                 |
| "You've used the AI a lot in the last few minutes" (429)                    | Our limit: 20 AI requests per user per 10 minutes | Wait (the `Retry-After` header says how long) or use another account                         |
| "Too many login attempts. Please wait 15 minutes." (429)                    | 10 wrong passwords for that email                 | Wait 15 minutes, or delete that email's document in the `ratelimits` collection in Atlas     |
| A function times out after 60 s                                             | Slow AI answer                                    | Retry; if it keeps happening, check the model and reasoning settings in `server/lib/groq.js` |
| Refreshing `/dashboard` gives Vercel's 404 page                             | SPA rewrite missing                               | `vercel.json` must rewrite `/(.*)` → `/index.html` (after the `/api` rule)                   |

Function logs: Vercel project → **Logs** (or Deployments → the deployment → Functions).
Server logs never contain secret values — only messages like `MONGODB_URI is not set`.

## 6. Before the webinar (checklist)

- [ ] Re-check the Groq model list; `GROQ_MODEL` in Vercel matches a current model.
- [ ] `npm run smoke -- https://<app>.vercel.app` → all ✓, exit code 0 (run it the same day).
- [ ] Atlas cluster is running (free clusters pause after long inactivity — open it once).
- [ ] Logged in once in the presentation browser; zoom level and dark/light mode set.
- [ ] Terminal with no secrets in scrollback; `.env` closed in the editor.
- [ ] Recovery commands at hand (see the `demo-recover` skill):

  ```bash
  git tag -l 'v*'                                # list checkpoints
  git stash push -u -m "demo-broken-$(date +%H%M)"   # keep the broken work
  git checkout v4-tailor                         # or v3-ats, v2-upload, v1-auth …
  npm install && npm --prefix client install     # only if dependencies changed
  npm run dev                                    # API :3001 + client :5173
  ```

- [ ] Production fallback: Vercel → Deployments → pick the last good deployment → ⋯ → **Promote to
      Production** (instant rollback, no rebuild).
