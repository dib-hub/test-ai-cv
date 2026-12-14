// "14 Dec 2026" — one date style for the whole app.
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// A safe PDF file name: letters, digits and hyphens only.
// pdfFileName('Ayesha Khan', 'CV', 'Frontend Developer Intern') → "Ayesha-Khan-CV-Frontend-Developer-Intern"
export function pdfFileName(...parts) {
  const name = parts
    .filter(Boolean)
    .join(' ')
    .normalize('NFD') // "é" → "e" + accent…
    .replace(/[̀-ͯ]/g, '') // …then drop the accent
    .replace(/[^a-zA-Z0-9]+/g, '-') // anything else becomes a hyphen
    .replace(/^-+|-+$/g, ''); // no hyphens at the start or end
  return name.slice(0, 80) || 'CV';
}
