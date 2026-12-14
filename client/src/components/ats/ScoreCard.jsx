// The big number at the top of the results.
// Colour bands: under 50 red, 50–74 amber, 75+ green.
function scoreBand(score) {
  if (score >= 75) return { name: 'green', label: 'Strong' };
  if (score >= 50) return { name: 'amber', label: 'Getting there' };
  return { name: 'red', label: 'Needs work' };
}

export default function ScoreCard({ score, previousScore }) {
  const band = scoreBand(score);
  // After saving accepted changes we re-run the analysis, so we can show "62 → 71".
  const hasPrevious = previousScore != null;

  return (
    <section className={`card score-card score-card--${band.name}`}>
      <h2>ATS score</h2>
      <p className="score-card__number">
        {hasPrevious && (
          <>
            <span className="score-card__old">{previousScore}</span>
            <span aria-label="improved to"> → </span>
          </>
        )}
        {score}
        <span className="score-card__max">/100</span>
      </p>
      <p className="score-card__band">{band.label}</p>
    </section>
  );
}
