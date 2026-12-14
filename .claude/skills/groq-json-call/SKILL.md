---
name: groq-json-call
description: The one standard pattern for calling Groq from the AI CV Parser backend — JSON mode, zod validation, configurable model, friendly 429 handling. Use whenever writing or changing any server code that calls the Groq API (CV parsing, ATS quality rating, suggestions, tailoring).
---

# Groq JSON call pattern

Groq is the only AI provider. Calls happen **only** in `server/`. All calls go through one helper, `server/lib/groq.js`, so the teaching story is: _one place talks to the AI; zod checks what comes back._

## The helper (create once, reuse everywhere)

```js
// server/lib/groq.js
// The one place that talks to the AI (Groq). zod checks what comes back.
import Groq from 'groq-sdk';

let client;
function getClient() {
  // Created lazily so tests and local dev without a key still boot.
  if (!client) client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

export class AiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
    this.expose = true; // our own friendly message: safe to show the user
  }
}

// gpt-oss models "think" before answering. Low reasoning effort keeps calls fast enough:
// a live ATS call took 21.7 s, so calls stay well under Vercel's 60 s function limit (vercel.json).
// Only gpt-oss gets the option; other models may not support it. Exported for unit tests.
export function reasoningSettings(model) {
  return model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {};
}

/**
 * Ask Groq for JSON and validate it with a zod schema.
 * Returns parsed, validated data — or throws AiError with a friendly message.
 */
export async function askGroqJson({ system, user, schema, temperature = 0.2 }) {
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) {
    throw new AiError('AI is not configured on this server', 503);
  }

  let completion;
  try {
    completion = await getClient().chat.completions.create({
      model: process.env.GROQ_MODEL, // never hard-code: Groq retires models
      temperature,
      ...reasoningSettings(process.env.GROQ_MODEL),
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    });
  } catch (err) {
    if (err.status === 429) {
      throw new AiError('The AI is busy right now — please retry in a few seconds.', 429);
    }
    throw new AiError('The AI service is unavailable. Please try again.');
  }

  let json;
  try {
    json = JSON.parse(completion.choices[0].message.content);
  } catch {
    throw new AiError('The AI returned an unreadable answer. Please try again.');
  }

  const result = schema.safeParse(json);
  if (!result.success) throw new AiError('The AI answer was incomplete. Please try again.');
  return result.data;
}

// Callers use ai.askJson(...) instead of importing askGroqJson directly,
// so tests can swap in a fake: t.mock.method(ai, 'askJson', async () => ({ ... })).
export const ai = { askJson: askGroqJson };
```

## The `ai` seam

- Callers import `ai` and call `ai.askJson({ system, user, schema })` — never `askGroqJson` directly. ES module imports can't be reassigned, but an object's property can, so this is the one place tests hook in.
- In tests: use `t.mock.method(ai, 'askJson', fake)` (see `server/test/fakeAi.js`); node:test restores it automatically.
- Callers that tidy the AI answer themselves (e.g. `parseCv.js` normalises then runs `profileSchema`) pass a loose schema such as `z.looseObject({})` and validate after normalising.

## Rules when using it

- Define a zod schema per call next to the caller (e.g. `server/lib/parseCv.js`). Describe the exact JSON shape in the system prompt too — JSON mode requires the word "JSON" in the prompt.
- Temperature 0.2 for parsing/scoring. Keep prompts in the calling file as a readable template string.
- Never log the API key, the full prompt with CV text, or the raw AI response in production.
- The central error handler turns `AiError` into `{ error: message }` with `err.status`.
- ATS: the AI returns only a 0–10 quality rating + suggestions; the final score is computed in `server/lib/ats.js`. If `askGroqJson` throws, ATS falls back to the code-based parts and sets `aiError`.
- ATS suggestions must pass the hallucination guard (`checkSuggestions`). Tailoring (v4) is the documented exception — see CLAUDE.md.
- In tests, use `t.mock.method(ai, 'askJson', fake)` (see `server/test/fakeAi.js`); node:test restores it automatically. Never hit the real API.
