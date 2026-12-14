// Create an error whose message is safe to show to the user, e.g.
//   throw httpError(409, 'An account with this email already exists');
// The error handler only shows messages of errors marked `expose`.
export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}
