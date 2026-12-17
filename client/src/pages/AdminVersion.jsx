import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate, pdfFileName } from '../lib/format.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import CvPreview from '../components/CvPreview.jsx';
import DownloadPdfButton from '../components/DownloadPdfButton.jsx';
import ScoreCompare from '../components/tailor/ScoreCompare.jsx';

// Admin view of one saved CV version (read-only).
export default function AdminVersion() {
  useNoIndex();
  const { userId, versionId } = useParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  usePageTitle(data ? `Admin · ${data.version.title || 'CV version'}` : 'Admin · CV version');

  useEffect(() => {
    api(`/admin/users/${userId}/versions/${versionId}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [userId, versionId]);

  const backLink = (
    <p>
      <Link to={`/admin/users/${userId}`}>← Back to {data?.user.email ?? 'user'}</Link>
    </p>
  );

  if (!data) {
    return (
      <main className="admin">
        {backLink}
        {error ? <Alert>{error}</Alert> : <Loading text="Loading CV version…" />}
      </main>
    );
  }

  const { version } = data;

  return (
    // `print-cv`: when printing, everything in here except the CV is hidden.
    <main className="admin version print-cv">
      <header className="no-print">
        {backLink}
        <h1>{version.title || 'Untitled CV'}</h1>
        <p className="muted">
          {version.targetRole} · {formatDate(version.createdAt)}
        </p>
        {version.atsScore != null && (
          <ScoreCompare baseScore={version.baseScore} atsScore={version.atsScore} />
        )}
      </header>

      {version.jobDescription && (
        <details className="card no-print admin__section">
          <summary>Job description</summary>
          <p className="admin__job">{version.jobDescription}</p>
        </details>
      )}

      <div className="version__toolbar no-print">
        <DownloadPdfButton fileName={pdfFileName(version.content.name, 'CV', version.targetRole)} />
      </div>
      <CvPreview content={version.content} highlightSkills={version.addedSkills} />
    </main>
  );
}
