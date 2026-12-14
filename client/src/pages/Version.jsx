import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import AddedSkills from '../components/AddedSkills.jsx';
import CvPreview from '../components/CvPreview.jsx';
import DownloadPdfButton from '../components/DownloadPdfButton.jsx';
import ProfileEditor from '../components/profile/ProfileEditor.jsx';
import EditableTitle from '../components/tailor/EditableTitle.jsx';
import ScoreCompare from '../components/tailor/ScoreCompare.jsx';
import { formatDate, pdfFileName } from '../lib/format.js';

export default function Version() {
  useNoIndex();
  const { id } = useParams();
  const navigate = useNavigate();

  const [version, setVersion] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // "Edit content": a copy of content we can change freely until Save or Cancel.
  const [draft, setDraft] = useState(null);

  usePageTitle(version?.title || 'CV version');

  useEffect(() => {
    api(`/cv/versions/${id}`)
      .then((data) => setVersion(data.version))
      .catch((err) => {
        if (err.status === 404) setNotFound(true);
        else setError(err.message);
      });
  }, [id]);

  // One helper for every change: PATCH, then show what the server saved (and re-scored).
  async function save(changes) {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const data = await api(`/cv/versions/${id}`, { method: 'PATCH', body: changes });
      setVersion(data.version);
      return data.version;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function renameTo(title) {
    const saved = await save({ title });
    return saved !== null;
  }

  async function removeSkill(skill) {
    const { content } = version;
    const skills = content.skills.filter((s) => s.toLowerCase() !== skill.toLowerCase());

    // The AI also weaves skills into bullets; the skills list alone may not contain it.
    if (skills.length === content.skills.length) {
      setNotice(
        `"${skill}" is mentioned in your experience or projects. Use Edit content to remove it.`,
      );
      return;
    }

    const saved = await save({ content: { ...content, skills } });
    const stillAdded = saved?.addedSkills.some((s) => s.toLowerCase() === skill.toLowerCase());
    if (stillAdded) {
      setNotice(
        `"${skill}" is still mentioned in your experience or projects. Use Edit content to remove it there too.`,
      );
    }
  }

  async function saveDraft(event) {
    event.preventDefault();
    const saved = await save({ content: draft });
    if (saved) setDraft(null);
  }

  async function handleDelete() {
    if (!window.confirm('Delete this CV version? This cannot be undone.')) return;
    setError('');
    try {
      await api(`/cv/versions/${id}`, { method: 'DELETE' });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    }
  }

  // ---------- Not found / loading ----------
  if (notFound) {
    return (
      <main className="not-found">
        <h1>Not found</h1>
        <p>This CV version doesn't exist.</p>
        <Link className="btn btn--primary" to="/dashboard">
          Back to dashboard
        </Link>
      </main>
    );
  }

  if (!version) {
    return (
      <main className="version">
        <h1>CV version</h1>
        {error ? <Alert>{error}</Alert> : <Loading text="Loading your CV version…" />}
      </main>
    );
  }

  const editing = draft !== null;

  return (
    // `print-cv`: when printing, everything in here except the CV is hidden.
    <main className="version print-cv">
      <header className="version__header no-print">
        <EditableTitle title={version.title} onSave={renameTo} disabled={saving} />
        <p className="muted">
          {version.targetRole} · {formatDate(version.createdAt)}
        </p>
        <ScoreCompare baseScore={version.baseScore} atsScore={version.atsScore} />
        {/* Older versions have no scoreNote; treat that as "nothing to say". */}
        {version.scoreNote && <p className="score-note small">{version.scoreNote}</p>}
      </header>

      <div className="no-print version__messages">
        {saving && <Loading text="Saving and re-scoring…" />}
        <Alert>{error}</Alert>
        <Alert type="info">{notice}</Alert>
      </div>

      {!editing && (
        <div className="no-print">
          <AddedSkills skills={version.addedSkills} onRemove={removeSkill} disabled={saving} />
        </div>
      )}

      <div className="version__toolbar no-print">
        {!editing && (
          <DownloadPdfButton
            fileName={pdfFileName(version.content.name, 'CV', version.targetRole)}
          />
        )}
        {!editing && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setDraft(structuredClone(version.content))}
          >
            Edit content
          </button>
        )}
        <button type="button" className="btn btn--danger" onClick={handleDelete}>
          Delete version
        </button>
      </div>

      {editing ? (
        <form className="profile-form no-print" onSubmit={saveDraft}>
          <ProfileEditor profile={draft} onChange={setDraft} />
          <div className="save-bar">
            <button className="btn btn--primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <CvPreview content={version.content} highlightSkills={version.addedSkills} />
      )}
    </main>
  );
}
