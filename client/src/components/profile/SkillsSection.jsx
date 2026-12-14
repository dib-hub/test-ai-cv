import ListInput from './ListInput.jsx';

export default function SkillsSection({ skills, onChange }) {
  return (
    <section className="card profile-section">
      <h2>Skills</h2>
      <ListInput
        label="Your skills"
        value={skills}
        onChange={onChange}
        separator=","
        hint="Separate skills with commas, e.g. React, JavaScript, SQL"
      />
      {skills.length > 0 && (
        <ul className="tags" aria-label="Skills preview">
          {skills.map((skill, index) => (
            <li key={index} className="tag">
              {skill}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
