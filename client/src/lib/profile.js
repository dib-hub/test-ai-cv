// Blank items used by the "Add" buttons.
export const emptyEducation = {
  institution: '',
  degree: '',
  field: '',
  startDate: '',
  endDate: '',
  grade: '',
};
export const emptyExperience = {
  company: '',
  title: '',
  location: '',
  startDate: '',
  endDate: '',
  bullets: [],
};
export const emptyProject = { name: '', description: '', tech: [], link: '' };

// The six things a complete profile needs. Used by the dashboard checklist.
export function profileChecklist(profile) {
  const { name, contact, skills, education, experience, projects } = profile;
  return [
    { label: 'Name', done: name.trim() !== '' },
    { label: 'Contact details', done: Boolean(contact.email || contact.phone) },
    { label: 'Skills', done: skills.length > 0 },
    { label: 'Education', done: education.length > 0 },
    { label: 'Experience', done: experience.length > 0 },
    { label: 'Projects', done: projects.length > 0 },
  ];
}
