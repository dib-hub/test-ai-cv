// Shows the CV text with every found keyword wrapped in <mark>.
//
// We never use innerHTML: we cut the text into pieces ourselves and let React
// render them, so nothing in a CV can ever be run as HTML.
//
// `matches` is [{ keyword, start, end }] with offsets into `text`.
function splitByMatches(text, matches) {
  // Sort by position and ignore anything outside the text.
  const sorted = matches
    .filter((m) => m.start >= 0 && m.end <= text.length && m.start < m.end)
    .sort((a, b) => a.start - b.start);

  const pieces = [];
  let cursor = 0; // everything before this index has been added already

  for (const match of sorted) {
    // Overlaps with the previous highlight: skip the part we already covered.
    const start = Math.max(match.start, cursor);
    if (start >= match.end) continue;

    if (start > cursor) {
      pieces.push({ text: text.slice(cursor, start), highlight: false });
    }
    pieces.push({ text: text.slice(start, match.end), highlight: true, keyword: match.keyword });
    cursor = match.end;
  }

  // Whatever is left after the last match.
  if (cursor < text.length) {
    pieces.push({ text: text.slice(cursor), highlight: false });
  }
  return pieces;
}

export default function HighlightedText({ text, matches }) {
  const pieces = splitByMatches(text, matches);

  return (
    <section className="card">
      <h2>Your CV as an ATS reads it</h2>
      <p className="muted small">Found keywords are highlighted.</p>
      <pre className="cv-text">
        {pieces.map((piece, index) =>
          piece.highlight ? (
            <mark key={index} title={piece.keyword}>
              {piece.text}
            </mark>
          ) : (
            piece.text
          ),
        )}
      </pre>
    </section>
  );
}
