import { z } from 'zod';

// Profile shape, used for PUT /api/profile (and later to check the AI-parsed CV).
// Every field is optional: missing strings become '' and missing lists become [].
// z.object() drops unknown keys, so clients can't sneak in fields like userId.
// Each helper takes a label so error messages say which field failed,
// e.g. "Skills: too many items (max 100)".

const text = (label, max) =>
  z
    .string({ error: `${label}: must be text` })
    .trim()
    .max(max, `${label}: text is too long (max ${max} characters)`)
    .default('');

const list = (label, item, max) =>
  z
    .array(item, { error: `${label}: must be a list` })
    .max(max, `${label}: too many items (max ${max})`)
    .default([]);

const education = z.object({
  institution: text('Education institution', 200),
  degree: text('Education degree', 200),
  field: text('Education field', 200),
  startDate: text('Education start date', 200),
  endDate: text('Education end date', 200),
  grade: text('Education grade', 200),
});

const experience = z.object({
  company: text('Experience company', 200),
  title: text('Experience title', 200),
  location: text('Experience location', 200),
  startDate: text('Experience start date', 200),
  endDate: text('Experience end date', 200),
  bullets: list('Experience bullets', text('Experience bullet', 500), 15),
});

const project = z.object({
  name: text('Project name', 200),
  description: text('Project description', 1000),
  tech: list('Project tech', text('Project tech item', 60), 30),
  link: text('Project link', 200),
});

const contact = z.object({
  email: text('Contact email', 200),
  phone: text('Contact phone', 200),
  location: text('Contact location', 200),
  linkedin: text('Contact LinkedIn', 200),
  github: text('Contact GitHub', 200),
  website: text('Contact website', 200),
});

export const profileSchema = z.object({
  name: text('Name', 120),
  // prefault (not default): an empty {} still goes through the schema, so its fields get their '' defaults.
  contact: contact.prefault({}),
  education: list('Education', education, 20),
  skills: list('Skills', text('Skill', 60), 100),
  experience: list('Experience', experience, 30),
  projects: list('Projects', project, 30),
});
