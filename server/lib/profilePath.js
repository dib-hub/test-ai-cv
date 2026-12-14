// Read a value from a profile with a dot path, e.g.
//   getAtPath(profile, 'experience.0.bullets.1') → the 2nd bullet of the 1st job.
// Only text values count: anything else (a list, an object, a missing path) gives undefined.
export function getAtPath(profile, path) {
  if (typeof path !== 'string' || path === '') return undefined;

  let value = profile;
  for (const key of path.split('.')) {
    // Object.hasOwn: only real fields, never inherited ones like "constructor" or "__proto__".
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) {
      return undefined;
    }
    value = value[key];
  }
  return typeof value === 'string' ? value : undefined;
}
