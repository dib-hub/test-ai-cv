#!/usr/bin/env node
// PreToolUse (Bash): before `git commit`, scan the staged diff for secrets and .env files.
// Before creating a `git tag`, require `npm test` to pass.
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const input = JSON.parse(await new Response(process.stdin).text());
if (input.tool_name !== 'Bash') process.exit(0);

const cmd = String(input.tool_input?.command || '');
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const git = (args) =>
  execSync(`git ${args}`, { cwd: projectDir, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });

function block(reason) {
  console.error(`Blocked by commit-gate hook: ${reason}`);
  process.exit(2);
}

const SECRET_PATTERNS = [
  [/gsk_[A-Za-z0-9]{20,}/, 'a Groq API key'],
  // (?!<) lets documentation placeholders like `user:<password>@` through; real passwords are still caught.
  [
    /mongodb(\+srv)?:\/\/[^\s:@/'"]+:(?!<)[^\s@/'"]+@/,
    'a MongoDB connection string with a password',
  ],
  // .env-style lines (`JWT_SECRET=abc…`), not code like `process.env.JWT_SECRET = 'test-secret'`.
  [
    // [ \t] not \s: \s would match a newline and read past an empty `KEY=` into the next line.
    /^\+[ \t]*(export[ \t]+)?(JWT_SECRET|GROQ_API_KEY|MONGODB_URI)[ \t]*=[ \t]*['"]?[^\s'"#]{6,}/m,
    'a secret env value',
  ],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
];

// ---- git commit: secret scan ----
if (/\bgit\s+(-C\s+\S+\s+)?commit\b/.test(cmd)) {
  try {
    // This hook runs BEFORE the whole command, so `git add -A && git commit` or `git commit -am`
    // hasn't staged anything yet: in those cases also scan unstaged and untracked files.
    const willStageMore =
      /\bgit\s+add\b/.test(cmd) ||
      /\bgit\s+commit\b[^;&|]*\s(-[a-zA-Z]*a[a-zA-Z]*|--all)\b/.test(cmd);
    const untracked = willStageMore
      ? git('ls-files --others --exclude-standard').split('\n').filter(Boolean)
      : [];

    const names = [
      git('diff --cached --name-only'),
      willStageMore ? git('diff --name-only') : '',
      ...untracked,
    ].join('\n');
    const envFile = names.split('\n').find((f) => /(^|\/)\.env(\.(?!example$).+)?$/.test(f));
    if (envFile)
      block(`${envFile} would be committed. Remove it and make sure .env* is in .gitignore.`);

    const diff = git('diff --cached') + (willStageMore ? git('diff') : '');
    const untrackedText = untracked
      .map((f) => path.join(projectDir, f))
      .filter((f) => fs.statSync(f).size < 1_000_000)
      .map((f) => '+' + fs.readFileSync(f, 'utf8').split('\n').join('\n+'))
      .join('\n');
    const added = (diff + '\n' + untrackedText)
      .split('\n')
      .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
      .join('\n');
    for (const [re, what] of SECRET_PATTERNS) {
      if (re.test(added))
        block(`the staged changes contain ${what}. Remove it and use an env var instead.`);
    }
  } catch (err) {
    if (err.status === 2) throw err;
    // Not a git repo yet, or nothing staged: let git report it.
  }
}

// ---- git tag <name>: tests must pass (listing/deleting tags is fine) ----
const tagMatch = cmd.match(/\bgit\s+tag\b([^;&|]*)/);
if (tagMatch) {
  const args = tagMatch[1].trim();
  const isListOrDelete =
    args === '' || /(^|\s)(-l|--list|-d|--delete|-v|--verify|-n\d*)\b/.test(args);
  if (!isListOrDelete && fs.existsSync(path.join(projectDir, 'package.json'))) {
    const run = spawnSync('npm', ['test', '--silent'], {
      cwd: projectDir,
      encoding: 'utf8',
      timeout: 170_000,
    });
    if (run.status !== 0) {
      const tail = `${run.stdout || ''}${run.stderr || ''}`.split('\n').slice(-25).join('\n');
      block(`npm test failed, so the stage can't be tagged yet.\n${tail}`);
    }
  }
}

process.exit(0);
