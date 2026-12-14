// "Added for this job": skills the AI put in the tailored CV that weren't in your profile.
// Each chip has a × button; the page removes the skill and saves (the server re-scores).
export default function AddedSkills({ skills, onRemove, disabled }) {
  if (skills.length === 0) return null;

  return (
    <section className="card added-skills">
      <h2>Added for this job ({skills.length})</h2>
      <p className="added-skills__warning">
        These weren't in your original CV. Keep only what you can honestly talk about in an
        interview.
      </p>
      <ul className="tags">
        {skills.map((skill) => (
          <li key={skill} className="chip chip--added">
            {skill}
            <button
              type="button"
              className="chip__remove"
              onClick={() => onRemove(skill)}
              disabled={disabled}
              aria-label={`Remove ${skill}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
