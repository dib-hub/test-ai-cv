// The user's saved CV versions (created from v2 onwards).
export default function VersionList({ versions }) {
  if (versions.length === 0) {
    return <p className="empty">Upload your CV to get started — coming in v2</p>;
  }

  return (
    <ul className="versions">
      {versions.map((version) => (
        <li key={version.id} className="versions__item">
          <div>
            <strong>{version.title || 'Untitled CV'}</strong>
            {version.targetRole && <span className="muted"> · {version.targetRole}</span>}
            <div className="muted small">{new Date(version.createdAt).toLocaleDateString()}</div>
          </div>
          {version.atsScore != null && <span className="score">{version.atsScore}</span>}
        </li>
      ))}
    </ul>
  );
}
