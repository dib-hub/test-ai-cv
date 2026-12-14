// A fake AI for tests: we never call the real Groq API.
// It replaces `ai.askJson` for one test only (node:test restores it afterwards).
import { ai, AiError } from '../lib/groq.js';

// Replace the AI for this test. `answer` is either a value the "AI" returns,
// or a function (args) => value that may also throw (e.g. an AiError).
// Like the real helper, the answer is checked with the caller's zod schema.
// Returns the mock, so tests can read `mock.calls`.
export function fakeAi(t, answer) {
  const mock = t.mock.method(ai, 'askJson', async (args) => {
    const json = typeof answer === 'function' ? await answer(args) : structuredClone(answer);
    if (args?.schema?.safeParse) {
      const result = args.schema.safeParse(json);
      if (!result.success) throw new AiError('The AI answer was incomplete. Please try again.');
      return result.data;
    }
    return json;
  });
  return mock.mock;
}

// Everything the code sent to the AI as text (system + user prompts),
// joined together so tests can search it.
export function sentText(call) {
  const args = call.arguments[0] ?? {};
  return [args.system, args.user].filter((part) => typeof part === 'string').join('\n');
}

// A complete answer the AI could give for our fixture CV.
export const GOOD_ANSWER = {
  name: 'Ayesha Khan',
  contact: {
    email: 'ayesha.demo@example.com',
    phone: '+92 300 0000000',
    location: 'Lahore, Pakistan',
    linkedin: '',
    github: '',
    website: '',
  },
  education: [
    {
      institution: 'Demo University of Lahore',
      degree: 'BS',
      field: 'Computer Science',
      startDate: '2022',
      endDate: 'Present',
      grade: 'CGPA 3.6',
    },
  ],
  skills: ['JavaScript', 'React', 'HTML', 'CSS', 'Git', 'Node.js', 'Tailwind CSS'],
  experience: [
    {
      company: 'Zephyrine Analytics',
      title: 'Frontend Intern',
      location: '',
      startDate: 'June 2025',
      endDate: 'August 2025',
      bullets: [
        'Built reusable React components for the customer dashboard.',
        'Improved page load time by lazy loading heavy charts.',
      ],
    },
  ],
  projects: [
    {
      name: 'StudyBuddy',
      description: 'A React app that helps students plan weekly revision sessions.',
      tech: ['React'],
      link: '',
    },
  ],
};

// An answer full of problems a real model produces: nulls, numbers,
// a missing section (projects) and far too many skills.
export const MESSY_ANSWER = {
  name: null,
  contact: { email: 'ayesha.demo@example.com', phone: 923000000000, location: null },
  education: [
    {
      institution: 'Demo University of Lahore',
      degree: null,
      field: 'Computer Science',
      startDate: 2022,
      endDate: 2026,
      grade: 3.6,
    },
  ],
  skills: Array.from({ length: 150 }, (_, i) => `Skill ${i + 1}`),
  experience: null,
  // projects is missing on purpose
};

// --- Tailored CVs (v4) -------------------------------------------------------------
// One tailor request asks the AI several times: once to tailor the CV, and once per
// analysis (the original profile and the tailored CV are both scored).
export const ANALYSIS_ANSWER = {
  rating: 8,
  summary: 'Clear and relevant.',
  flaws: [],
  suggestions: [],
};

// The ATS analysis is the only call whose system prompt casts the AI as a recruiter.
export function isAnalysisCall(args) {
  return /recruiter/i.test(args?.system ?? '');
}

// Fake AI for the tailor flow. `tailoring` and `analysis` are answers or functions (args) => answer
// (a function may throw, e.g. an AiError). Returns the mock, like fakeAi.
export function fakeTailorAi(t, { tailoring, analysis = ANALYSIS_ANSWER }) {
  return fakeAi(t, (args) => {
    const answer = isAnalysisCall(args) ? analysis : tailoring;
    return typeof answer === 'function' ? answer(args) : structuredClone(answer);
  });
}
