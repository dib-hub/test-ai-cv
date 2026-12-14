// Shows the three parts the score is made of and how much each one counts.
// The weights come from the server, so this stays correct if they ever change.
function Part({ label, part }) {
  // quality.score is null when the AI failed: show that instead of a fake 0.
  const unavailable = part.score == null;

  return (
    <li className="breakdown__part">
      <div className="breakdown__label">
        <span>
          {label} <span className="muted small">({part.weight}%)</span>
        </span>
        <strong>{unavailable ? 'unavailable' : `${part.score}/100`}</strong>
      </div>
      <div
        className={`progress ${unavailable ? 'progress--unavailable' : ''}`}
        role="progressbar"
        aria-label={label}
        aria-valuenow={unavailable ? undefined : part.score}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {!unavailable && <div className="progress__bar" style={{ width: `${part.score}%` }} />}
      </div>
    </li>
  );
}

export default function BreakdownBar({ breakdown }) {
  const { keywords, sections, quality } = breakdown;

  return (
    <section className="card breakdown">
      <h2>How the score is made</h2>
      {/* Teaching line: AI gives judgement, code gives consistency. */}
      <p className="muted small">
        Keywords {keywords.weight}% · Sections {sections.weight}% · AI quality {quality.weight}%
      </p>
      <ul className="breakdown__parts">
        <Part label="Keywords" part={keywords} />
        <Part label="Sections" part={sections} />
        <Part label="AI quality" part={quality} />
      </ul>
      {quality.summary && <p className="breakdown__summary">{quality.summary}</p>}
      {sections.missing.length > 0 && (
        <p className="small muted">Missing sections: {sections.missing.join(', ')}</p>
      )}
    </section>
  );
}
