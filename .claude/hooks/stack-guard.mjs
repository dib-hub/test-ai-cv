#!/usr/bin/env node
// PreToolUse: keep the project on the stack CLAUDE.md defines.
// 1) api/ may only contain index.js (every file there becomes a Vercel function).
// 2) No forbidden packages (pdf-parse crashes on Vercel; Groq is the only AI provider).
import path from 'node:path';

const input = JSON.parse(await new Response(process.stdin).text());
const { tool_name: tool, tool_input: args = {} } = input;
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

const FORBIDDEN = [
  'pdf-parse', // native canvas dep breaks the Vercel function
  'openai', // Groq is the only AI provider
  '@anthropic-ai/sdk',
  '@google/generative-ai',
  '@google/genai',
  'cohere-ai',
  '@mistralai/mistralai',
  'langchain',
  'bcrypt', // native build; use bcryptjs
];

function block(reason) {
  console.error(`Blocked by stack-guard hook: ${reason}`);
  process.exit(2);
}

if (['Edit', 'Write', 'MultiEdit'].includes(tool) && args.file_path) {
  const rel = path.relative(projectDir, path.resolve(projectDir, args.file_path));
  const parts = rel.split(path.sep);

  if (parts[0] === 'api' && rel !== path.join('api', 'index.js')) {
    block(`only api/index.js may live in api/ (got ${rel}). Put code in server/ instead.`);
  }

  if (path.basename(rel) === 'package.json') {
    const text = [args.content, args.new_string, ...(args.edits || []).map((e) => e.new_string)]
      .filter(Boolean)
      .join('\n');
    for (const pkg of FORBIDDEN) {
      const escaped = pkg.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
      if (new RegExp(`"${escaped}"\\s*:`).test(text))
        block(`"${pkg}" is not allowed by CLAUDE.md's stack.`);
    }
  }
}

if (tool === 'Bash') {
  const cmd = String(args.command || '');
  const install = cmd.match(/\b(?:npm|pnpm|yarn)\s+(?:i|install|add)\b([^;&|]*)/);
  if (install) {
    const pkgs = install[1].split(/\s+/).filter((t) => t && !t.startsWith('-'));
    for (const raw of pkgs) {
      const name = raw.replace(/(?<=.)@[^/]*$/, ''); // strip @version
      if (FORBIDDEN.includes(name)) block(`"${name}" is not allowed by CLAUDE.md's stack.`);
    }
  }
}

process.exit(0);
