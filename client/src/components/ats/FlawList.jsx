// Problems found in the CV, most serious first.
const SEVERITIES = [
  { key: 'high', title: 'Fix first' },
  { key: 'medium', title: 'Worth fixing' },
  { key: 'low', title: 'Nice to have' },
];

export default function FlawList({ flaws }) {
  if (flaws.length === 0) {
    return (
      <section className="card">
        <h2>Problems</h2>
        <p className="muted">No problems found. Nice!</p>
      </section>
    );
  }

  return (
    <section className="card flaws">
      <h2>Problems ({flaws.length})</h2>
      {SEVERITIES.map(({ key, title }) => {
        const group = flaws.filter((flaw) => flaw.severity === key);
        if (group.length === 0) return null;

        return (
          <div key={key} className={`flaws__group flaws__group--${key}`}>
            <h3>
              {title} ({group.length})
            </h3>
            <ul>
              {group.map((flaw) => (
                <li key={flaw.id}>{flaw.message}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
