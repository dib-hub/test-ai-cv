import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import FileDrop from '../components/FileDrop.jsx';
import ProfileEditor from '../components/profile/ProfileEditor.jsx';

export default function Upload() {
  useNoIndex();
  usePageTitle('Upload CV');
  const navigate = useNavigate();

  // Step 1: choosing and reading the file
  const [file, setFile] = useState(null);
  const [reading, setReading] = useState(false);
  // Step 2: reviewing what the AI found (null until the AI has answered)
  const [draft, setDraft] = useState(null);
  const [meta, setMeta] = useState(null);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [hasProfile, setHasProfile] = useState(false);

  // Only used for the "replaces your current profile" warning, so a failure here isn't shown.
  useEffect(() => {
    api('/profile')
      .then((data) => setHasProfile(data.profile.id != null))
      .catch(() => {});
  }, []);

  async function handleRead() {
    setError('');
    setReading(true);
    try {
      const formData = new FormData();
      formData.append('file', file); // the server expects the field name "file"
      const data = await api('/cv/parse', { method: 'POST', body: formData });
      setDraft(data.profile);
      setMeta(data.meta);
    } catch (err) {
      setError(err.message);
    } finally {
      setReading(false);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api('/profile', { method: 'PUT', body: draft });
      navigate('/profile', { state: { message: 'Profile saved from your CV.' } });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function startOver() {
    setFile(null);
    setDraft(null);
    setMeta(null);
    setError('');
  }

  // ---------- Step 2: review ----------
  if (draft) {
    return (
      <main>
        <h1>Review your CV</h1>
        <div className="upload-notes">
          <Alert type="info">
            Check what the AI extracted. Fix anything that's wrong, then save.
          </Alert>
          {hasProfile && <Alert type="warning">Saving replaces your current profile.</Alert>}
          <p className="muted small">
            Read from {meta.fileName} · {meta.characters.toLocaleString()} characters
          </p>
        </div>

        <form className="profile-form" onSubmit={handleSave}>
          <ProfileEditor profile={draft} onChange={setDraft} />

          <div className="save-bar">
            <button className="btn btn--primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save to my profile'}
            </button>
            <button className="btn btn--ghost" type="button" onClick={startOver} disabled={saving}>
              Start over
            </button>
            <Alert>{error}</Alert>
          </div>
        </form>
      </main>
    );
  }

  // ---------- Step 1: choose a file ----------
  return (
    <main className="upload">
      <h1>Upload your CV</h1>
      <p className="muted">
        The AI reads your CV and fills in your profile. You can check and fix everything before
        saving. Your file is not stored.
      </p>

      <FileDrop file={file} onSelect={setFile} disabled={reading} />
      <p className="upload-hint">
        Scanned or photographed CVs can't be read — export your CV from Word or Google Docs as
        PDF/DOCX.
      </p>

      <div>
        <button
          className="btn btn--primary"
          type="button"
          onClick={handleRead}
          disabled={!file || reading}
        >
          Read my CV
        </button>
      </div>

      {reading && <Loading text="Reading your CV… this can take 10–20 seconds" />}
      <Alert>{error}</Alert>
    </main>
  );
}
