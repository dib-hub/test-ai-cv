// "Your CV: 58 → Tailored: 86 for this job"
export default function ScoreCompare({ baseScore, atsScore }) {
  return (
    <p className="score-compare">
      {baseScore != null && (
        <>
          <span>
            Your CV: <strong className="score-compare__old">{baseScore}</strong>
          </span>
          <span aria-hidden="true"> → </span>
        </>
      )}
      <span>
        Tailored: <strong className="score-compare__new">{atsScore}</strong>
      </span>{' '}
      <span className="muted">for this job</span>
    </p>
  );
}
