#!/usr/bin/env node
// PreToolUse: never open, edit or print .env files (the screen is shared live).
// .env.example is allowed — it only holds empty placeholders.
import path from 'node:path';

const input = JSON.parse(await new Response(process.stdin).text());
const { tool_name: tool, tool_input: args = {} } = input;

const isSecretEnvFile = (p) => {
  const name = path.basename(String(p || ''));
  return /^\.env(\..+)?$/.test(name) && name !== '.env.example';
};

function block(reason) {
  console.error(`Blocked by protect-env hook: ${reason}`);
  process.exit(2);
}

if (['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  if (isSecretEnvFile(args.file_path))
    block(
      `${path.basename(args.file_path)} may contain secrets. Ask the user to edit it themselves.`,
    );
}

if (tool === 'Grep' || tool === 'Glob') {
  if (isSecretEnvFile(args.path)) block('searching inside .env files is not allowed.');
}

if (tool === 'Bash') {
  const cmd = String(args.command || '');
  // A ".env" token (optionally ".env.local" etc.) that is not ".env.example".
  const envToken = /(^|[\s'"=\/<>])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s'";|&)<>])/;
  if (envToken.test(cmd))
    block('this command touches a .env file. Ask the user to do it themselves.');
  // Text in single quotes is never run as a command (e.g. grep -E 'x|env'), so ignore it here.
  const unquoted = cmd.replace(/'[^']*'/g, "''");
  const dumpsEnv =
    /(^|[;&|(]\s*)(printenv|env)\s*($|[|;&>)])/.test(unquoted) ||
    /\bexport\s+-p\b/.test(unquoted) ||
    /(^|[;&|]\s*)set\s*($|[|;&>])/.test(unquoted) ||
    /\bprocess\.env\b(?!\s*[.[])/.test(cmd) || // whole process.env, e.g. node -p process.env
    /\$\{?(GROQ_API_KEY|JWT_SECRET|MONGODB_URI)\b/.test(cmd);
  if (dumpsEnv) {
    block('printing environment variables could reveal secrets.');
  }
}

process.exit(0);
