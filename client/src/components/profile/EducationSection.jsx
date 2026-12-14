import ListEditor from './ListEditor.jsx';
import TextField from './TextField.jsx';
import { emptyEducation } from '../../lib/profile.js';

export default function EducationSection({ education, onChange }) {
  return (
    <ListEditor
      title="Education"
      items={education}
      onChange={onChange}
      newItem={emptyEducation}
      renderItem={(item, updateField) => (
        <div className="grid-2">
          <TextField
            label="Institution"
            value={item.institution}
            onChange={(v) => updateField('institution', v)}
          />
          <TextField
            label="Degree"
            value={item.degree}
            onChange={(v) => updateField('degree', v)}
          />
          <TextField
            label="Field of study"
            value={item.field}
            onChange={(v) => updateField('field', v)}
          />
          <TextField
            label="Grade / CGPA"
            value={item.grade}
            onChange={(v) => updateField('grade', v)}
          />
          <TextField
            label="Start"
            value={item.startDate}
            onChange={(v) => updateField('startDate', v)}
            placeholder="2022"
          />
          <TextField
            label="End"
            value={item.endDate}
            onChange={(v) => updateField('endDate', v)}
            placeholder="2026 or Present"
          />
        </div>
      )}
    />
  );
}
