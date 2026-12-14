import { httpError } from '../lib/httpError.js';

// validate(schema) checks req.body with zod before the route runs.
// The route then receives clean data: trimmed, defaults filled in, unknown keys removed.
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      // One clear message is easier for users than a list of every problem.
      throw httpError(400, result.error.issues[0].message);
    }
    req.body = result.data;
    next();
  };
}
