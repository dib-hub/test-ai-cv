import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { isProfileEmpty } from '../lib/profile.js';
import { pdfFileName } from '../lib/format.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import CvPreview from '../components/CvPreview.jsx';
import DownloadPdfButton from '../components/DownloadPdfButton.jsx';
import EmptyProfileNotice from '../components/EmptyProfileNotice.jsx';

// Your saved profile as a finished CV, ready to download as a PDF.
export default function ProfilePreview() {
  useNoIndex();
  usePageTitle('CV preview');

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/profile')
      .then((data) => setProfile(data.profile))
      .catch((err) => setError(err.message));
  }, []);

  return (
    // `print-cv`: when printing, everything in here except the CV is hidden.
    <main className="version print-cv">
      <header className="no-print">
        <h1>Your CV</h1>
        <p className="muted">
          Built from your saved profile. Download it as a PDF, or{' '}
          <Link to="/profile">go back to edit your profile</Link>.
        </p>
      </header>

      {!profile && !error && <Loading text="Loading your profile…" />}
      <Alert>{error}</Alert>

      {profile && isProfileEmpty(profile) && (
        <div className="no-print">
          <EmptyProfileNotice reason="There's nothing to preview yet, so add your CV first." />
        </div>
      )}

      {profile && !isProfileEmpty(profile) && (
        <>
          <div className="version__toolbar no-print">
            <DownloadPdfButton fileName={pdfFileName(profile.name, 'CV')} />
            <Link className="btn btn--ghost" to="/profile">
              Edit profile
            </Link>
          </div>
          <p className="muted small no-print">
            In the print dialog, choose "Save as PDF" as the destination.
          </p>
          <CvPreview content={profile} />
        </>
      )}
    </main>
  );
}
