// One small fetch wrapper for every call to our backend.
// Usage: const data = await api('/health');
//        await api('/auth/login', { method: 'POST', body: { email, password } });
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include', // send the auth cookie
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  // Not every response is JSON (e.g. a proxy error page), so parse carefully.
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error || 'Request failed');
  }
  return data;
}
