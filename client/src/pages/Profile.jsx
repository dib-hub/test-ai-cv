import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import ProfileEditor from '../components/profile/ProfileEditor.jsx';

export default function Profile() {
  useNoIndex();
  usePageTitle('Profile');
  // Other pages can send a message along, e.g. the upload page after saving.
  // We copy it into local state so it shows once, then clear the browser's
  // history state so the message doesn't come back after a reload.
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState(location.state?.message ?? '');

  useEffect(() => {
    if (location.state?.message) {
      navigate('.', { replace: true, state: null });
    }
  }, [location.state, navigate]);

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api('/profile')
      .then((data) => setProfile(data.profile))
      .catch((err) => setError(err.message));
  }, []);

  function handleChange(nextProfile) {
    setProfile(nextProfile);
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      // The server replaces the whole profile, so we send all of it.
      // Extra fields like id or updatedAt are fine: the server's schema ignores them.
      const data = await api('/profile', { method: 'PUT', body: profile });
      setProfile(data.profile);
      setSaved(true);
      setMessage(''); // the "saved from your CV" message is old news now
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return (
      <main>
        <h1>Your profile</h1>
        {error ? <Alert>{error}</Alert> : <Loading text="Loading your profile…" />}
      </main>
    );
  }

  return (
    <main>
      <div className="page-heading">
        <div>
          <h1>Your profile</h1>
          <p className="muted">This is the information your CVs are built from.</p>
        </div>
        <Link className="btn btn--ghost" to="/profile/preview">
          Preview &amp; download
        </Link>
      </div>
      {message && (
        <div className="page-message">
          <Alert type="success">{message}</Alert>
        </div>
      )}

      <form className="profile-form" onSubmit={handleSubmit}>
        <ProfileEditor profile={profile} onChange={handleChange} />

        <div className="save-bar">
          <button className="btn btn--primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
          {saved && <Alert type="success">Saved</Alert>}
          <Alert>{error}</Alert>
        </div>
      </form>
    </main>
  );
}
