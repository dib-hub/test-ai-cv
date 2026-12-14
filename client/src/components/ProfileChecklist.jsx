import { Link } from 'react-router-dom';

// Shows which parts of the profile are filled in, with a progress bar.
export default function ProfileChecklist({ items }) {
  const doneCount = items.filter((item) => item.done).length;
  const percent = Math.round((doneCount / items.length) * 100);

  return (
    <section className="card">
      <h2>Profile completeness</h2>
      <p className="muted">
        {doneCount} of {items.length} sections complete
      </p>

      <div
        className="progress"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="progress__bar" style={{ width: `${percent}%` }} />
      </div>

      <ul className="checklist">
        {items.map((item) => (
          <li key={item.label} className={item.done ? 'checklist__item--done' : ''}>
            <span aria-hidden="true">{item.done ? '✓' : '○'}</span> {item.label}
            <span className="visually-hidden">{item.done ? ' (done)' : ' (missing)'}</span>
          </li>
        ))}
      </ul>

      {doneCount < items.length && (
        <Link className="btn btn--primary" to="/profile">
          Complete your profile
        </Link>
      )}
    </section>
  );
}
