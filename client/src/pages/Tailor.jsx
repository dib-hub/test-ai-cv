import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { isProfileEmpty } from '../lib/profile.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import EmptyProfileNotice from '../components/EmptyProfileNotice.jsx';
import TailorForm from '../components/tailor/TailorForm.jsx';

export default function Tailor() {
  useNoIndex();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ targetRole: '', jobDescription: '', title: '' });
  const [tailoring, setTailoring] = useState(false);
  const [error, setError] = useState('');

  // We only need the profile to know whether there is anything to tailor.
  useEffect(() => {
    api('/profile')
      .then((data) => setProfile(data.profile))
      .catch((err) => setError(err.message));
  }, []);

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

      {profile && !isProfileEmpty(profile) && (
        <TailorForm form={form} onChange={setForm} onSubmit={handleSubmit} disabled={tailoring} />
      )}

      {tailoring && <Loading text="Tailoring your CV to this job… ~15–30 s" />}
      <Alert>{error}</Alert>
    </main>
  );
}
