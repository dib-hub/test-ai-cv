// Suggestions point at a text in the profile with a "path" in dot notation,
// e.g. "experience.0.bullets.1" = profile.experience[0].bullets[1].
//
// setAtPath returns a NEW profile with that one value changed. We never edit
// the original object: React only notices a change when it gets a new object,
// and keeping the original lets us undo or compare later.
export function setAtPath(profile, path, value) {
  return setAtKeys(profile, path.split('.'), value);
}

function setAtKeys(current, keys, value) {
  const [key, ...rest] = keys;
  // Copy this level (array or object), then replace just the one key.
  const copy = Array.isArray(current) ? [...current] : { ...current };
  copy[key] = rest.length === 0 ? value : setAtKeys(current[key], rest, value);
  return copy;
}
