import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { profileChecklist } from '../lib/profile.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import ProfileChecklist from '../components/ProfileChecklist.jsx';
import VersionList from '../components/VersionList.jsx';

// A brand-new profile has none of the checklist items filled in.
function isEmpty(profile) {
  return profileChecklist(profile).every((item) => !item.done);
}

export default function Dashboard() {
  useNoIndex();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Load both at the same time.
    Promise.all([api('/profile'), api('/cv/versions')])
      .then(([profileData, versionsData]) => {
        setProfile(profileData.profile);
        setVersions(versionsData.versions);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main>
      <h1>Welcome{profile?.name ? `, ${profile.name}` : ''}</h1>
      <p className="muted">Signed in as {user.email}</p>

      <Alert>{error}</Alert>
      {loading && <Loading />}

      {!loading && !error && isEmpty(profile) && (
        <section className="card upload-nudge">
          <h2>Start with the CV you already have</h2>
          <p>Upload a PDF or DOCX and the AI fills in your profile for you.</p>
          <Link className="btn btn--primary" to="/upload">
            Upload your CV
          </Link>
        </section>
      )}

      {!loading && !error && (
        <div className="dashboard">
          <ProfileChecklist items={profileChecklist(profile)} />
          <section className="card">
            <h2>Your CV versions</h2>
            <VersionList versions={versions} />
          </section>
        </div>
      )}

      <p>
        <Link to="/profile">Edit your profile →</Link>
      </p>
    </main>
  );
}
