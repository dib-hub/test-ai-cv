---
name: stage-checkpoint
description: Finish a build stage of the AI CV Parser and tag it (v0-scaffold, v1-auth, v2-upload, v3-ats, v4-tailor, v5-deployed). Use when a stage's code is written and needs testing, review, commit and a git tag — or when the user says "checkpoint", "tag the stage" or "finish this stage".
---

# Stage checkpoint

Every stage ends the same way so the live demo can always recover with `git checkout <tag>`.

Stage tags (from CLAUDE.md): `v0-scaffold`, `v1-auth`, `v2-upload`, `v3-ats`, `v4-tailor`, `v5-deployed`.

## Steps

1. **Confirm the stage** — name the tag you're about to create and check it doesn't already exist (`git tag -l`). Find the previous tag (the review baseline).
2. **Tests** — run `npm test` at the repo root. All must pass. Fix real bugs in app code (via the owning builder agent); never delete or weaken a test to get green.
3. **Build** — run `npm run build` (or `npm --prefix client run build`). Must succeed with no errors.
4. **Smoke run** — start the API briefly (`node server/dev.js` in the background), hit `GET /api/health` (and the stage's key endpoint), then stop _that_ process by its PID.
5. **Review** — launch `security-reviewer` and `conventions-reviewer` **in parallel** (one message, two Agent calls). Tell each the previous tag so they review only this stage's diff.
6. **Fix** — every `blocker` must be fixed (send it to the agent that owns the file); fix `should-fix` items unless they'd derail the stage — list any you defer. Re-run steps 2–3 after fixes.
7. **Commit** — `git add -A`, check `git status` that no `.env` file is staged, commit with message `<tag>: <one-line summary>` (plus the attribution trailer). The commit hook scans for secrets.
8. **Tag** — `git tag -a <tag> -m "<one-line summary>"`. The tag hook re-runs `npm test`.
9. **Report** — tag name, test count, reviewer verdicts, deferred items, and the recovery command: `git checkout <tag>`.

Do not push unless the user asks.
