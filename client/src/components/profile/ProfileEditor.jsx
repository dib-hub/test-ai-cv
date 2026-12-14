import ContactSection from './ContactSection.jsx';
import SkillsSection from './SkillsSection.jsx';
import EducationSection from './EducationSection.jsx';
import ExperienceSection from './ExperienceSection.jsx';
import ProjectsSection from './ProjectsSection.jsx';

// All profile sections in one place. Shared by /profile and the /upload review step,
// so the AI's result is edited with exactly the same fields as a saved profile.
// The parent owns the data: we only report the new profile through onChange.
export default function ProfileEditor({ profile, onChange }) {
  // Change one top-level field, e.g. update('skills', ['React']).
  function update(field, value) {
    onChange({ ...profile, [field]: value });
  }

  return (
    <>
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
      <ProjectsSection projects={profile.projects} onChange={(list) => update('projects', list)} />
    </>
  );
}
