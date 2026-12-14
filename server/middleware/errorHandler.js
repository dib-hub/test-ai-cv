// Central error handler: every error ends up here and becomes { error: message }.
// Express recognises error handlers by their 4 arguments, so `next` must stay.
export function errorHandler(err, req, res, next) {
  // express.json() throws this when the request body is not valid JSON.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const raw = err.status ?? err.statusCode;
  const status = Number.isInteger(raw) && raw >= 400 && raw <= 599 ? raw : 500;

  if (status >= 500) {
    // Log server-side only (never the request body — it may contain personal data).
    console.error(err);
  }

  // Fail closed: only messages we marked as safe (see lib/httpError.js) reach the user.
  // Database or AI errors can mention internal details, so they get a generic message.
  // During local development and tests we show everything to make debugging easier.
  const isDev = ['development', 'test'].includes(process.env.NODE_ENV);
  const message = isDev || err.expose === true ? err.message : 'Something went wrong';

  res.status(status).json({ error: message || 'Something went wrong' });
}
