// Small helpers shared by the auth, profile and ownership tests.
import request from 'supertest';
import app from '../app.js';

export const PASSWORD = 'correct-horse-1';

// A supertest agent keeps cookies between requests, like a browser.
// Registers a new account and returns { agent, user }.
export async function registerAgent(email, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ email, password });
  if (res.status !== 201) {
    throw new Error(`register failed for ${email}: ${res.status} ${res.text}`);
  }
  return { agent, user: res.body.user };
}

// Returns the Set-Cookie line for the `token` cookie, or undefined.
export function tokenCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  return cookies.find((line) => line.startsWith('token='));
}

// True when a JSON response mentions the given key anywhere (deeply).
export function containsKey(value, key) {
  if (Array.isArray(value)) return value.some((item) => containsKey(item, key));
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => k === key || containsKey(v, key));
  }
  return false;
}
