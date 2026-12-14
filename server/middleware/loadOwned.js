import mongoose from 'mongoose';
import { httpError } from '../lib/httpError.js';

// loadOwned(Model) loads the document in req.params.id, but only if it belongs to the logged-in user.
// Someone else's document gets 404, not 403: a 403 would confirm that the id exists.
export function loadOwned(Model) {
  return async (req, res, next) => {
    const { id } = req.params;

    // A malformed id can't match anything; checking first avoids a database cast error (500).
    const doc = mongoose.isObjectIdOrHexString(id)
      ? await Model.findOne({ _id: id, userId: req.userId })
      : null;

    if (!doc) {
      throw httpError(404, 'Not found');
    }

    req.doc = doc;
    next();
  };
}
