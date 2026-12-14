import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import ContactSection from '../components/profile/ContactSection.jsx';
import SkillsSection from '../components/profile/SkillsSection.jsx';
import EducationSection from '../components/profile/EducationSection.jsx';
import ExperienceSection from '../components/profile/ExperienceSection.jsx';
import ProjectsSection from '../components/profile/ProjectsSection.jsx';

export default function Profile() {
  useNoIndex();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api('/profile')
      .then((data) => setProfile(data.profile))
      .catch((err) => setError(err.message));
  }, []);

  // Change one top-level field, e.g. update('skills', ['React']).
  function update(field, value) {
    setProfile({ ...profile, [field]: value });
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
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return error ? <Alert>{error}</Alert> : <Loading text="Loading your profile…" />;
  }

  return (
    <main>
      <h1>Your profile</h1>
      <p className="muted">This is the information your CVs are built from.</p>

      <form className="profile-form" onSubmit={handleSubmit}>
        <ContactSection
          name={profile.name}
          contact={profile.contact}
          onNameChange={(name) => update('name', name)}
          onContactChange={(contact) => update('contact', contact)}
        />
        <SkillsSection skills={profile.skills} onChange={(skills) => update('skills', skills)} />
        <EducationSection
          education={profile.education}
          onChange={(list) => update('education', list)}
        />
        <ExperienceSection
          experience={profile.experience}
          onChange={(list) => update('experience', list)}
        />
        <ProjectsSection
          projects={profile.projects}
          onChange={(list) => update('projects', list)}
        />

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
