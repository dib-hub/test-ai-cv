// Fictional data for the tailored-CV (v4) tests. Never a real person.

// Ayesha's saved profile. It never mentions TypeScript or Jest.
export const AYESHA = {
  name: 'Ayesha Khan',
  contact: {
    email: 'ayesha@example.com',
    phone: '+92 300 0000000',
    location: 'Lahore',
    linkedin: 'linkedin.com/in/ayesha-demo',
    github: 'github.com/ayesha-demo',
    website: '',
  },
  education: [
    {
      institution: 'Demo University',
      degree: 'BS',
      field: 'Computer Science',
      startDate: '2022',
      endDate: 'Present',
      grade: '3.6 CGPA',
    },
  ],
  skills: ['React', 'JavaScript', 'HTML', 'CSS', 'Git'],
  experience: [
    {
      company: 'Demo Labs',
      title: 'Web Intern',
      location: 'Remote',
      startDate: 'Jun 2024',
      endDate: 'Aug 2024',
      bullets: ['Built a dashboard in React', 'Cut page load time by 30% with lazy loading'],
    },
    {
      company: 'Campus Library',
      title: 'Student Assistant',
      location: 'Lahore',
      startDate: 'Jan 2023',
      endDate: 'May 2024',
      bullets: ['Helped students find books'],
    },
  ],
  projects: [
    {
      name: 'StudyBuddy',
      description: 'A revision planner for students',
      tech: ['React'],
      link: '',
    },
  ],
};

// A frontend internship ad. Its skills: React, TypeScript, Jest, CSS, Git.
export const JOB_DESCRIPTION =
  'We are hiring a Frontend Intern. Required: React, TypeScript, Jest and CSS. ' +
  'Nice to have: Git and good teamwork.';

export const TARGET_ROLE = 'Frontend Intern';

// What the AI may send back when tailoring: only skills, experience and projects.
// TypeScript appears in the skills and a bullet; Jest only in the skills list
// (so removing it from the skills removes it from the CV completely).
export const TAILORING_ANSWER = {
  skills: ['React', 'TypeScript', 'Jest', 'CSS', 'Git', 'Teamwork'],
  experience: [
    {
      index: 0,
      title: 'Frontend Intern',
      bullets: [
        'Built a dashboard in React and TypeScript',
        'Cut page load time by 30% with lazy loading',
      ],
    },
  ],
  projects: [
    { index: 0, description: 'A revision planner for students, built with React', tech: ['React'] },
  ],
};

// Text that only the tailored CV contains (not the profile, not the job description),
// so a fake AI can tell which of the two CVs it is being asked to score.
export const ONLY_IN_TAILORED_CV = 'React and TypeScript';
