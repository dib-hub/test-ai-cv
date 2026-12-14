import { Link } from 'react-router-dom';
import { formatDate } from '../lib/format.js';

// The user's saved CV versions. Each one links to its own page.
export default function VersionList({ versions }) {
  return (
    <>
      {versions.length === 0 ? (
        <p className="empty">No CV versions yet. Tailor your CV to a job to create one.</p>
      ) : (
        <ul className="versions">
          {versions.map((version) => (
            <li key={version.id}>
              <Link to={`/versions/${version.id}`} className="versions__item">
                <div>
                  <strong>{version.title || 'Untitled CV'}</strong>
                  {version.targetRole && <span className="muted"> · {version.targetRole}</span>}
                  <div className="muted small">{formatDate(version.createdAt)}</div>
                </div>
                {version.atsScore != null && (
                  <span className="score">
                    {version.baseScore != null && (
                      <span className="muted">{version.baseScore} → </span>
                    )}
                    {version.atsScore}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="versions__cta">
        <Link className="btn btn--primary" to="/tailor">
          Tailor to a job
        </Link>
      </p>
    </>
  );
}
