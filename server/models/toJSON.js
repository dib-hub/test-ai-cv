// Shared JSON settings for every model: decides what a document looks like in API responses.
// - `_id` becomes `id` (friendlier for the frontend)
// - `__v` is Mongoose's internal version counter: not useful to clients
// - `userId`, `passwordHash` and `tokenVersion` must never leave the server
export const toJSON = {
  transform(doc, ret) {
    ret.id = ret._id?.toString() ?? null;
    delete ret._id;
    delete ret.__v;
    delete ret.userId;
    delete ret.passwordHash;
    delete ret.tokenVersion;
    return ret;
  },
};
