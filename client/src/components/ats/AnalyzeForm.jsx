const ROLES = [
  { value: 'frontend', label: 'Frontend developer' },
  { value: 'backend', label: 'Backend developer' },
  { value: 'fullstack', label: 'Full-stack developer' },
  { value: 'mobile', label: 'Mobile developer' },
  { value: 'data', label: 'Data / ML' },
  { value: 'devops', label: 'DevOps / Cloud' },
];

// The ATS form: pick a role, optionally paste a job ad. The page owns the values.
export default function AnalyzeForm({
  targetRole,
  onTargetRoleChange,
  jobDescription,
  onJobDescriptionChange,
  onSubmit,
  disabled,
}) {
  return (
    <form className="card form" onSubmit={onSubmit}>
      <label className="field">
        Target role
        <select value={targetRole} onChange={(e) => onTargetRoleChange(e.target.value)}>
          {ROLES.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Job description (optional)
        <textarea
          rows={6}
          maxLength={15000}
          value={jobDescription}
          onChange={(e) => onJobDescriptionChange(e.target.value)}
          placeholder="Paste a job ad to check your CV against its keywords"
        />
        <span className="field__hint">
          Without one, we use the usual keywords for the role you picked.
        </span>
      </label>

      <div>
        <button className="btn btn--primary" type="submit" disabled={disabled}>
          Analyse my CV
        </button>
      </div>
    </form>
  );
}
