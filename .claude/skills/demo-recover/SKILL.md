---
name: demo-recover
description: Recover the live webinar demo fast by jumping to a known-good stage tag and restarting the app. Use when something breaks during the live session, or the user says "recover", "reset to v2", "roll back to the last checkpoint" or "the demo is broken".
---

# Demo recovery (target: running again in under a minute)

1. **Pick the tag** — `git tag -l 'v*'`. Default to the latest tag unless the user names one (`v0-scaffold` … `v5-deployed`).
2. **Save the broken work** (never throw it away silently):
   ```bash
   git stash push -u -m "demo-broken-$(date +%H%M)"
   ```
   Tell the user the stash name; `git stash list` / `git stash pop` brings it back.
3. **Jump** — to keep working on top of the checkpoint, create a branch from it:
   ```bash
   git switch -c live-from-<tag> <tag>
   ```
   (If the user just wants to _show_ that stage, `git checkout <tag>` is fine.)
4. **Reinstall only if deps changed** — compare lockfiles against the tag; if they differ (or `node_modules` is missing): `npm install && npm --prefix client install`.
5. **Restart** — stop only the dev processes _you_ started (by PID/task id), then start:
   - API: `npm run dev` (port 3001; uses in-memory Mongo if `MONGODB_URI` is unset — data resets, so re-register the demo user "Ayesha").
   - Client: `npm --prefix client run dev` (port 5173).
6. **Verify** — `curl -s localhost:3001/api/health` and open `http://localhost:5173`.
7. **Report** — one short line: "Back on `<tag>`, app running at http://localhost:5173. Broken work stashed as `<name>`."

Never open or print `.env` while recovering — the audience can see the screen.
