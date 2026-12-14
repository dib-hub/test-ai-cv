// The skill dictionary: finds technical skills in any text with plain regex (no AI).
// Used for keyword coverage, highlighting and the hallucination guard.

// Each skill has one canonical `name` plus `aliases` people also write.
// `caseSensitive: true` is for skills that are also ordinary English words
// ("Express", "Swift", "REST"…): only the exact spelling counts, so "express ideas" doesn't match.
export const TECH_SKILLS = [
  // Languages
  { name: 'JavaScript', aliases: ['JS', 'ES6', 'ECMAScript'] },
  { name: 'TypeScript', aliases: ['TS'] },
  { name: 'Python', aliases: [] },
  { name: 'Java', aliases: [] },
  { name: 'Kotlin', aliases: [] },
  { name: 'Swift', aliases: [], caseSensitive: true },
  { name: 'Dart', aliases: [], caseSensitive: true },
  { name: 'C++', aliases: ['CPP'] },
  { name: 'C#', aliases: ['C Sharp'] },
  { name: 'Go', aliases: ['Golang'], caseSensitive: true },
  { name: 'Rust', aliases: [], caseSensitive: true },
  { name: 'Ruby', aliases: [] },
  { name: 'PHP', aliases: [] },
  { name: 'Scala', aliases: [] },
  { name: 'MATLAB', aliases: [] },
  { name: 'Bash', aliases: ['Shell scripting', 'Shell script'] },
  { name: 'PowerShell', aliases: [] },
  { name: 'SQL', aliases: [] },
  { name: 'HTML', aliases: ['HTML5'] },
  { name: 'CSS', aliases: ['CSS3'] },
  { name: 'Sass', aliases: ['SCSS'] },
  { name: 'Solidity', aliases: [] },

  // Frontend
  { name: 'React', aliases: ['React.js', 'ReactJS'] },
  { name: 'React Native', aliases: [] },
  { name: 'Next.js', aliases: ['NextJS'] },
  { name: 'Vue.js', aliases: ['Vue', 'VueJS'] },
  { name: 'Nuxt.js', aliases: ['Nuxt'] },
  { name: 'Angular', aliases: ['AngularJS'] },
  { name: 'Svelte', aliases: ['SvelteKit'] },
  { name: 'jQuery', aliases: [] },
  { name: 'Redux', aliases: ['Redux Toolkit'] },
  { name: 'Tailwind CSS', aliases: ['Tailwind', 'TailwindCSS'] },
  { name: 'Bootstrap', aliases: [] },
  { name: 'Material UI', aliases: ['MUI'] },
  { name: 'Vite', aliases: [] },
  { name: 'Webpack', aliases: [] },
  { name: 'Responsive Design', aliases: ['Responsive web design'] },
  { name: 'Flexbox', aliases: [] },
  { name: 'CSS Grid', aliases: [] },
  { name: 'Accessibility', aliases: ['a11y', 'WCAG'] },
  { name: 'Figma', aliases: [] },
  { name: 'Three.js', aliases: [] },

  // Backend
  { name: 'Node.js', aliases: ['Node', 'NodeJS'] },
  { name: 'Express', aliases: ['Express.js', 'ExpressJS'], caseSensitive: true },
  { name: 'NestJS', aliases: ['Nest.js'] },
  { name: 'Django', aliases: [] },
  { name: 'Flask', aliases: [], caseSensitive: true },
  { name: 'FastAPI', aliases: [] },
  { name: 'Spring Boot', aliases: [] },
  { name: 'Laravel', aliases: [] },
  { name: 'Ruby on Rails', aliases: ['Rails'], caseSensitive: true },
  { name: '.NET', aliases: ['.NET Core', 'dotnet'] },
  { name: 'ASP.NET', aliases: ['ASP.NET Core'] },
  {
    name: 'REST API',
    aliases: ['REST', 'REST APIs', 'RESTful', 'RESTful API', 'RESTful APIs'],
    caseSensitive: true,
  },
  { name: 'GraphQL', aliases: [] },
  { name: 'WebSockets', aliases: ['WebSocket', 'Socket.io'] },
  { name: 'Microservices', aliases: ['Microservice'] },
  { name: 'OAuth', aliases: ['OAuth2', 'OAuth 2.0'] },
  { name: 'JWT', aliases: ['JSON Web Token', 'JSON Web Tokens'] },

  // Databases
  { name: 'MongoDB', aliases: ['Mongo'] },
  { name: 'Mongoose', aliases: [] },
  { name: 'PostgreSQL', aliases: ['Postgres'] },
  { name: 'MySQL', aliases: [] },
  { name: 'SQLite', aliases: [] },
  { name: 'Redis', aliases: [] },
  { name: 'Firebase', aliases: ['Firestore'] },
  { name: 'Supabase', aliases: [] },
  { name: 'NoSQL', aliases: [] },
  { name: 'Prisma', aliases: [] },
  { name: 'Elasticsearch', aliases: [] },
  { name: 'Oracle', aliases: [], caseSensitive: true },

  // Mobile
  { name: 'Flutter', aliases: [] },
  { name: 'Android', aliases: [] },
  { name: 'iOS', aliases: [] },
  { name: 'SwiftUI', aliases: [] },
  { name: 'Jetpack Compose', aliases: [] },

  // DevOps & cloud
  { name: 'Git', aliases: [] },
  { name: 'GitHub', aliases: [] },
  { name: 'GitLab', aliases: [] },
  { name: 'Docker', aliases: [] },
  { name: 'Kubernetes', aliases: ['K8s'] },
  { name: 'AWS', aliases: ['Amazon Web Services'] },
  { name: 'Azure', aliases: ['Microsoft Azure'] },
  { name: 'Google Cloud', aliases: ['GCP', 'Google Cloud Platform'] },
  { name: 'Vercel', aliases: [] },
  { name: 'Netlify', aliases: [] },
  { name: 'CI/CD', aliases: ['CI / CD', 'Continuous Integration'] },
  { name: 'GitHub Actions', aliases: [] },
  { name: 'Jenkins', aliases: [] },
  { name: 'Terraform', aliases: [] },
  { name: 'Ansible', aliases: [] },
  { name: 'Linux', aliases: ['Ubuntu'] },
  { name: 'Nginx', aliases: [] },
  { name: 'Prometheus', aliases: [] },
  { name: 'Grafana', aliases: [] },

  // Testing
  { name: 'Jest', aliases: [] },
  { name: 'Vitest', aliases: [] },
  { name: 'Cypress', aliases: [] },
  { name: 'Playwright', aliases: [] },
  { name: 'Selenium', aliases: [] },
  { name: 'React Testing Library', aliases: ['Testing Library'] },
  { name: 'Unit Testing', aliases: ['Unit tests'] },

  // Data & AI
  { name: 'Pandas', aliases: [] },
  { name: 'NumPy', aliases: [] },
  { name: 'Scikit-learn', aliases: ['sklearn', 'scikit learn'] },
  { name: 'TensorFlow', aliases: [] },
  { name: 'PyTorch', aliases: [] },
  { name: 'Keras', aliases: [] },
  { name: 'Machine Learning', aliases: ['ML'] },
  { name: 'Deep Learning', aliases: [] },
  { name: 'NLP', aliases: ['Natural Language Processing'] },
  { name: 'Computer Vision', aliases: ['OpenCV'] },
  { name: 'Statistics', aliases: [] },
  { name: 'Jupyter', aliases: ['Jupyter Notebook'] },
  { name: 'Power BI', aliases: ['PowerBI'] },
  { name: 'Tableau', aliases: [] },
  { name: 'Excel', aliases: ['Microsoft Excel'], caseSensitive: true },
  { name: 'Data Visualization', aliases: ['Data Visualisation'] },
  { name: 'Apache Spark', aliases: ['PySpark'] },
  { name: 'Hadoop', aliases: [] },
  { name: 'Airflow', aliases: [] },
  { name: 'ETL', aliases: [] },

  // Tools & practices
  { name: 'Postman', aliases: [] },
  { name: 'Jira', aliases: [] },
  { name: 'Agile', aliases: [], caseSensitive: true },
  { name: 'Scrum', aliases: [] },
  { name: 'Unity', aliases: [], caseSensitive: true },
  { name: 'OOP', aliases: ['Object-Oriented Programming', 'Object Oriented Programming'] },
  { name: 'Data Structures', aliases: ['Data Structures and Algorithms', 'DSA'] },
];

// Soft skills are ordinary words: the hallucination guard ignores them,
// so findSkills() never reports them.
export const SOFT_SKILLS = [
  'communication',
  'teamwork',
  'leadership',
  'problem solving',
  'time management',
  'collaboration',
  'adaptability',
  'critical thinking',
  'creativity',
  'attention to detail',
  'mentoring',
  'public speaking',
  'presentation',
  'negotiation',
  'organisation',
  'self-motivated',
  'work ethic',
  'empathy',
  'conflict resolution',
  'decision making',
];

// Default keywords per target role, used when there is no (useful) job description.
// Every name here is a canonical name from TECH_SKILLS.
export const ROLE_KEYWORDS = {
  frontend: [
    'JavaScript',
    'TypeScript',
    'React',
    'HTML',
    'CSS',
    'Tailwind CSS',
    'Redux',
    'Next.js',
    'Git',
    'REST API',
    'Jest',
    'Responsive Design',
    'Figma',
  ],
  backend: [
    'Node.js',
    'Express',
    'Python',
    'Java',
    'SQL',
    'PostgreSQL',
    'MongoDB',
    'REST API',
    'Docker',
    'Git',
    'Redis',
    'GraphQL',
    'AWS',
  ],
  fullstack: [
    'JavaScript',
    'TypeScript',
    'React',
    'Node.js',
    'Express',
    'MongoDB',
    'SQL',
    'REST API',
    'Git',
    'Docker',
    'HTML',
    'CSS',
    'Next.js',
  ],
  mobile: [
    'Kotlin',
    'Swift',
    'Flutter',
    'Dart',
    'React Native',
    'Android',
    'iOS',
    'Firebase',
    'Git',
    'REST API',
    'Java',
    'SwiftUI',
    'Jetpack Compose',
  ],
  data: [
    'Python',
    'SQL',
    'Pandas',
    'NumPy',
    'Scikit-learn',
    'Machine Learning',
    'TensorFlow',
    'PyTorch',
    'Power BI',
    'Tableau',
    'Excel',
    'Statistics',
    'Jupyter',
  ],
  devops: [
    'Docker',
    'Kubernetes',
    'AWS',
    'CI/CD',
    'Linux',
    'Terraform',
    'Git',
    'GitHub Actions',
    'Jenkins',
    'Bash',
    'Ansible',
    'Prometheus',
    'Azure',
  ],
};

// --- Building the regex (once, when the module loads) -------------------------

// Every way of writing a skill, in lower case → which skill it is and how it is spelled.
const TERMS = new Map();
for (const skill of TECH_SKILLS) {
  for (const term of [skill.name, ...skill.aliases]) {
    TERMS.set(term.toLowerCase(), { skill, term });
  }
}

// Characters like . + # ( ) are special in a regex; escape them so "C++" means the text "C++".
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

// Longest terms first: at each position the regex tries alternatives in order,
// so "React Native" wins over "React" and "Node.js" over "Node".
const alternatives = [...TERMS.values()]
  .map(({ term }) => term)
  .sort((a, b) => b.length - a.length)
  .map((term) => escapeRegex(term).replace(/ /g, '\\s+')); // "Tailwind  CSS" still matches

// Custom boundaries instead of \b, because \b doesn't work next to "+", "#" or ".":
// - before: no letter, digit, _, +, # or "." (so "SQL" isn't found in "MySQL", "JS" not in "Foo.js")
// - after:  no letter, digit, _, + or # (so "Java" isn't found in "JavaScript"; "React." still matches)
const SKILL_REGEX = new RegExp(`(?<![\\w+#.])(?:${alternatives.join('|')})(?![\\w+#])`, 'gi');

// --- Public helpers ------------------------------------------------------------

/**
 * Find every technical skill in a text.
 * Returns [{ name, start, end }] — `name` is the canonical name, start/end are offsets into `text`.
 * `anyCase: true` ignores the caseSensitive rule ("flask", "golang" count too) — for the guard.
 */
export function findSkills(text, { anyCase = false } = {}) {
  if (typeof text !== 'string' || text === '') return [];

  const found = [];
  for (const match of text.matchAll(SKILL_REGEX)) {
    const written = match[0].replace(/\s+/g, ' ');
    const { skill, term } = TERMS.get(written.toLowerCase());
    // Skills that are also normal words must be written exactly (e.g. "Express", not "express").
    if (skill.caseSensitive && !anyCase && written !== term) continue;
    found.push({ name: skill.name, start: match.index, end: match.index + match[0].length });
  }
  return found;
}

/** The canonical names of the skills in a text, each once, in order of first appearance. */
export function uniqueSkillNames(text, options) {
  return [...new Set(findSkills(text, options).map((match) => match.name))];
}
