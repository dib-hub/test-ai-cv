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
