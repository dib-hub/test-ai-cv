#!/usr/bin/env node
// PostToolUse: format edited source files with the project's Prettier so code looks clean on screen.
// Silently does nothing until Prettier is installed (root devDependency).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const input = JSON.parse(await new Response(process.stdin).text());
const file = input.tool_input?.file_path;
if (!file || !/\.(m?js|jsx|css|html)$/.test(file)) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const prettier = path.join(projectDir, 'node_modules', '.bin', 'prettier');
if (!fs.existsSync(prettier) || !fs.existsSync(file)) process.exit(0);

spawnSync(prettier, ['--write', '--log-level', 'silent', file], {
  cwd: projectDir,
  timeout: 20_000,
});
process.exit(0);
