// Found keywords in green, missing ones in red.
function ChipList({ title, words, variant }) {
  return (
    <div>
      <h3>
        {title} ({words.length})
      </h3>
      {words.length === 0 ? (
        <p className="muted small">None</p>
      ) : (
        <ul className="tags">
          {words.map((word) => (
            <li key={word} className={`chip chip--${variant}`}>
              {word}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function KeywordChips({ keywords }) {
  // The server tells us where the keyword list came from.
  const source =
    keywords.source === 'jobDescription'
      ? 'Keywords taken from your job description.'
      : 'Keywords from the standard list for this role (paste a job description for a closer match).';

  return (
    <section className="card keywords">
      <h2>Keywords</h2>
      <p className="muted small">{source}</p>
      <ChipList title="Found" words={keywords.found} variant="found" />
      <ChipList title="Missing" words={keywords.missing} variant="missing" />
    </section>
  );
}
