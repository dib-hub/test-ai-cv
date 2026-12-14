// A single-column CV built from a profile-shaped `content` object.
// Plain semantic HTML (h1, h2, ul) so it reads well, prints well and parses well in an ATS.
// `highlightSkills` (optional) marks skills on screen only; print CSS removes the mark.
// `.cv-preview` is the only thing that prints (see the print CSS in index.css).

// "Jan 2024 – Present", "2023", or nothing.
function dateRange(start, end) {
  return [start, end].filter(Boolean).join(' – ');
}

function ContactLine({ contact }) {
  const parts = [
    contact.email,
    contact.phone,
    contact.location,
    contact.linkedin,
    contact.github,
    contact.website,
  ].filter(Boolean);

  if (parts.length === 0) return null;
  return <p className="cv__contact">{parts.join(' · ')}</p>;
}

function Skills({ skills, highlightSkills }) {
  if (skills.length === 0) return null;
  const highlighted = highlightSkills.map((skill) => skill.toLowerCase());

  return (
    <section className="cv__section">
      <h2>Skills</h2>
      <ul className="cv__skills">
        {skills.map((skill) => {
          const isAdded = highlighted.includes(skill.toLowerCase());
          return (
            <li key={skill} className={isAdded ? 'cv__added' : undefined}>
              {skill}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Experience({ experience }) {
  if (experience.length === 0) return null;

  return (
    <section className="cv__section">
      <h2>Experience</h2>
      {experience.map((job, index) => (
        <article key={index} className="cv__item">
          <div className="cv__item-head">
            <h3>
              {job.title}
              {job.company && <span className="cv__org"> · {job.company}</span>}
            </h3>
            <span className="cv__dates">{dateRange(job.startDate, job.endDate)}</span>
          </div>
          {job.location && <p className="cv__meta">{job.location}</p>}
          {job.bullets.length > 0 && (
            <ul>
              {job.bullets.map((bullet, i) => (
                <li key={i}>{bullet}</li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </section>
  );
}

function Projects({ projects }) {
  if (projects.length === 0) return null;

  return (
    <section className="cv__section">
      <h2>Projects</h2>
      {projects.map((project, index) => (
        <article key={index} className="cv__item">
          <h3>
            {project.name}
            {project.link && <span className="cv__org"> · {project.link}</span>}
          </h3>
          {project.description && <p>{project.description}</p>}
          {project.tech.length > 0 && <p className="cv__meta">Tech: {project.tech.join(', ')}</p>}
        </article>
      ))}
    </section>
  );
}

function Education({ education }) {
  if (education.length === 0) return null;

  return (
    <section className="cv__section">
      <h2>Education</h2>
      {education.map((school, index) => (
        <article key={index} className="cv__item">
          <div className="cv__item-head">
            <h3>
              {[school.degree, school.field].filter(Boolean).join(', ')}
              {school.institution && <span className="cv__org"> · {school.institution}</span>}
            </h3>
            <span className="cv__dates">{dateRange(school.startDate, school.endDate)}</span>
          </div>
          {school.grade && <p className="cv__meta">Grade: {school.grade}</p>}
        </article>
      ))}
    </section>
  );
}

export default function CvPreview({ content, highlightSkills = [] }) {
  return (
    <article className="cv cv-preview" aria-label="CV preview">
      <header className="cv__header">
        <h1>{content.name || 'Your name'}</h1>
        <ContactLine contact={content.contact} />
      </header>
      <Skills skills={content.skills} highlightSkills={highlightSkills} />
      <Experience experience={content.experience} />
      <Projects projects={content.projects} />
      <Education education={content.education} />
    </article>
  );
}
