import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate, pdfFileName } from '../lib/format.js';
import { isProfileEmpty } from '../lib/profile.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import CvPreview from '../components/CvPreview.jsx';
import DownloadPdfButton from '../components/DownloadPdfButton.jsx';

// Admin view of one user: their account, saved CV versions and profile (as a CV).
export default function AdminUser() {
  useNoIndex();
  const { userId } = useParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  usePageTitle(data ? `Admin · ${data.user.email}` : 'Admin · User');

  useEffect(() => {
    api(`/admin/users/${userId}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [userId]);

  if (!data) {
    return (
      <main className="admin">
        <p>
          <Link to="/admin">← All users</Link>
        </p>
        {error ? <Alert>{error}</Alert> : <Loading text="Loading user…" />}
      </main>
    );
  }

  const { user, profile, versions } = data;
  const hasProfile = profile && !isProfileEmpty(profile);

  return (
    // `print-cv`: when printing, everything in here except the CV is hidden.
    <main className="admin version print-cv">
      <header className="no-print">
        <p>
          <Link to="/admin">← All users</Link>
        </p>
        <h1>{user.email}</h1>
        <p className="muted">
          {user.role === 'admin' ? 'Admin' : 'User'} · joined {formatDate(user.createdAt)}
        </p>
      </header>

      <section className="card no-print admin__section">
        <h2>CV versions ({versions.length})</h2>
        {versions.length === 0 ? (
          <p>No tailored versions yet.</p>
        ) : (
          <ul className="versions">
            {versions.map((version) => (
              <li key={version.id}>
                <Link
                  to={`/admin/users/${user.id}/versions/${version.id}`}
                  className="versions__item"
                >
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
      </section>

      <h2 className="no-print">Profile</h2>
      {hasProfile ? (
        <>
          <div className="version__toolbar no-print">
            <DownloadPdfButton fileName={pdfFileName(profile.name, 'CV')} />
          </div>
          <CvPreview content={profile} />
        </>
      ) : (
        <p className="empty no-print">This user hasn't saved a profile yet.</p>
      )}
    </main>
  );
}
