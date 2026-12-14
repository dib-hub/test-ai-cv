// One small fetch wrapper for every call to our backend.
// Usage: const data = await api('/health');
//        await api('/auth/login', { method: 'POST', body: { email, password } });
//        await api('/cv/parse', { method: 'POST', body: formData }); // file upload
export async function api(path, { method = 'GET', body } = {}) {
  // FormData (file uploads) is sent as-is: the browser sets the multipart
  // Content-Type header itself, including the boundary the server needs.
  const isForm = body instanceof FormData;
  const isJson = body && !isForm;

  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include', // send the auth cookie
    headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
    body: isJson ? JSON.stringify(body) : body,
  });

  // Not every response is JSON (e.g. a proxy error page), so parse carefully.
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    // 504 = Vercel stopped the function (time limit): its error page isn't JSON, so say it ourselves.
    const fallback =
      res.status === 504 ? 'The AI took too long to answer. Please try again.' : 'Request failed';
    const error = new Error(data?.error || fallback);
    error.status = res.status; // lets a page react to e.g. 404 "not found"
    throw error;
  }
  return data;
}
