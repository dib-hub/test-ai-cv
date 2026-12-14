const JD_MIN = 50;
const JD_MAX = 15000;

// The tailoring form: target role, job description (with a character counter) and an optional title.
// The page owns the values in one `form` object.
export default function TailorForm({ form, onChange, onSubmit, disabled }) {
  function update(field, value) {
    onChange({ ...form, [field]: value });
  }

  const jdLength = form.jobDescription.trim().length;
  const tooShort = jdLength < JD_MIN;

  return (
    <form className="card form" onSubmit={onSubmit}>
      <label className="field">
        Target role
        <input
          value={form.targetRole}
          onChange={(e) => update('targetRole', e.target.value)}
          placeholder="e.g. Frontend Developer Intern"
          minLength={2}
          maxLength={100}
          required
        />
      </label>

      <label className="field">
        Job description
        <textarea
          rows={10}
          maxLength={JD_MAX}
          value={form.jobDescription}
          onChange={(e) => update('jobDescription', e.target.value)}
          placeholder="Paste the full job ad here"
          required
        />
        <span className={`field__hint ${tooShort ? 'field__hint--warn' : ''}`} aria-live="polite">
          {jdLength.toLocaleString()} / {JD_MAX.toLocaleString()} characters
          {tooShort && ` — at least ${JD_MIN} needed`}
        </span>
      </label>

      <label className="field">
        Title (optional)
        <input
          value={form.title}
          onChange={(e) => update('title', e.target.value)}
          placeholder="e.g. Acme internship"
          maxLength={120}
        />
        <span className="field__hint">Leave empty and we'll use the role and today's date.</span>
      </label>

      <div>
        <button
          className="btn btn--primary"
          type="submit"
          disabled={disabled || tooShort || form.targetRole.trim().length < 2}
        >
          Tailor my CV
        </button>
      </div>
    </form>
  );
}
