import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { isProfileEmpty } from '../lib/profile.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import EmptyProfileNotice from '../components/EmptyProfileNotice.jsx';
import TailorForm from '../components/tailor/TailorForm.jsx';

// Same limit as the server: it refuses to tailor once you have this many versions.
const MAX_VERSIONS = 20;

export default function Tailor() {
  useNoIndex();
  usePageTitle('Tailor to a job');
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [versionCount, setVersionCount] = useState(0);
  const [form, setForm] = useState({ targetRole: '', jobDescription: '', title: '' });
  const [tailoring, setTailoring] = useState(false);
  const [error, setError] = useState('');

  // The profile tells us whether there is anything to tailor;
  // the version count whether there is room for one more.
  useEffect(() => {
    Promise.all([api('/profile'), api('/cv/versions')])
      .then(([profileData, versionsData]) => {
        setVersionCount(versionsData.versions.length);
        setProfile(profileData.profile);
      })
      .catch((err) => setError(err.message));
  }, []);

  const atLimit = versionCount >= MAX_VERSIONS;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setTailoring(true);

    // The title is optional: only send it when the user typed one.
    const body = {
      targetRole: form.targetRole.trim(),
      jobDescription: form.jobDescription.trim(),
    };
    if (form.title.trim()) body.title = form.title.trim();

    try {
      const data = await api('/cv/tailor', { method: 'POST', body });
      navigate(`/versions/${data.version.id}`);
    } catch (err) {
      setError(err.message);
      setTailoring(false);
    }
  }

  return (
    <main className="narrow-page">
      <h1>Tailor to a job</h1>
      <p className="muted">
        Paste a job ad and the AI builds a version of your CV that matches it. Your profile stays
        unchanged.
      </p>

      {!profile && !error && <Loading text="Loading your profile…" />}
      {profile && isProfileEmpty(profile) && (
        <EmptyProfileNotice reason="We tailor your saved profile, so add your CV first." />
      )}

      {profile && !isProfileEmpty(profile) && atLimit && (
        <Alert type="warning">
          You have {MAX_VERSIONS} saved versions — delete one to tailor a new CV. Open a version
          from your <Link to="/dashboard">dashboard</Link> and press Delete version.
        </Alert>
      )}

      {profile && !isProfileEmpty(profile) && (
        <TailorForm
          form={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          disabled={tailoring || atLimit}
        />
      )}

      {tailoring && <Loading text="Tailoring your CV to this job… this can take up to a minute" />}
      <Alert>{error}</Alert>
    </main>
  );
}
