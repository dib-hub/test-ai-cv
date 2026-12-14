import { z } from 'zod';
import { ai, AiError } from './groq.js';
import { profileSchema } from './profileSchema.js';

// Long CVs are cut off here: keeps the request fast and within the model's limits.
const MAX_TEXT = 20_000;

// Size limits for the AI's answer. They mirror server/lib/profileSchema.js,
// so a trimmed answer always passes that schema.
const LIMITS = {
  text: 200, // most text fields
  name: 120,
  description: 1000,
  bullet: 500,
  shortItem: 60, // one skill or one tech name
  education: 20,
  skills: 100,
  experience: 30,
  bullets: 15,
  projects: 30,
  tech: 30,
};

// The exact JSON shape we want back. Shown to the AI so it knows what to fill in.
const EMPTY_PROFILE = {
  name: '',
  contact: { email: '', phone: '', location: '', linkedin: '', github: '', website: '' },
  education: [{ institution: '', degree: '', field: '', startDate: '', endDate: '', grade: '' }],
  skills: [''],
  experience: [{ company: '', title: '', location: '', startDate: '', endDate: '', bullets: [''] }],
  projects: [{ name: '', description: '', tech: [''], link: '' }],
};

const SYSTEM_PROMPT = `You extract information from a CV (resume) into JSON.

Rules:
- Use ONLY information that is written in the CV text. Never invent or guess anything.
- If something is missing, use "" for text and [] for lists.
- Write dates exactly as they appear in the CV (e.g. "Sep 2022", "2021 - Present").
- "skills" is a list of short skill names, e.g. ["React", "Python", "Git"].
- Copy experience bullets as written in the CV, one bullet per list item.
- "tech" in a project lists the technologies used in that project.

Answer with a single JSON object in exactly this shape
(the lists show one example item; return as many items as the CV has, or none):
${JSON.stringify(EMPTY_PROFILE, null, 2)}`;

/**
 * Turn the plain text of a CV into a profile object (same shape as PUT /api/profile).
 * Throws AiError if the AI fails or its answer can't be used.
 */
export async function parseCv(cvText) {
  const answer = await ai.askJson({
    system: SYSTEM_PROMPT,
    user: `CV text:\n\n${cvText.slice(0, MAX_TEXT)}`,
    // Accept any JSON object here; we tidy it up and check it properly below.
    schema: z.looseObject({}),
    temperature: 0.2,
  });

  const result = profileSchema.safeParse(normaliseProfile(answer));
  if (!result.success) throw new AiError('The AI answer was incomplete. Please try again.');
  return result.data;
}

// --- Normalising -------------------------------------------------------------
// AI answers are sometimes slightly off: null instead of "", a number instead of text,
// one string instead of a list, or text longer than we allow. We fix those small things
// so the user still gets a result (limits: see LIMITS at the top).

function normaliseProfile(answer) {
  const contact = isObject(answer.contact) ? answer.contact : {};
  return {
    name: text(answer.name, LIMITS.name),
    contact: {
      email: text(contact.email),
      phone: text(contact.phone),
      location: text(contact.location),
      linkedin: text(contact.linkedin),
      github: text(contact.github),
      website: text(contact.website),
    },
    education: objectList(answer.education, LIMITS.education, (item) => ({
      institution: text(item.institution),
      degree: text(item.degree),
      field: text(item.field),
      startDate: text(item.startDate),
      endDate: text(item.endDate),
      grade: text(item.grade),
    })),
    skills: textList(answer.skills, LIMITS.skills, LIMITS.shortItem),
    experience: objectList(answer.experience, LIMITS.experience, (item) => ({
      company: text(item.company),
      title: text(item.title),
      location: text(item.location),
      startDate: text(item.startDate),
      endDate: text(item.endDate),
      bullets: textList(item.bullets, LIMITS.bullets, LIMITS.bullet),
    })),
    projects: objectList(answer.projects, LIMITS.projects, (item) => ({
      name: text(item.name),
      description: text(item.description, LIMITS.description),
      tech: textList(item.tech, LIMITS.tech, LIMITS.shortItem),
      link: text(item.link),
    })),
  };
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Any value → trimmed text of at most `max` characters ('' if it isn't text or a number).
function text(value, max = LIMITS.text) {
  if (typeof value === 'number' || typeof value === 'boolean') value = String(value);
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

// A list of texts. A single string like "React, Node" becomes ["React", "Node"].
function textList(value, maxItems, maxLength) {
  if (typeof value === 'string') value = value.split(/[,\n]/);
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item, maxLength))
    .filter((item) => item !== '')
    .slice(0, maxItems);
}

// A list of objects, each tidied by `normaliseItem`. Non-objects are dropped.
function objectList(value, maxItems, normaliseItem) {
  if (!Array.isArray(value)) return [];
  return value.filter(isObject).slice(0, maxItems).map(normaliseItem);
}
