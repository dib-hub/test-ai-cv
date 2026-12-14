import ListEditor from './ListEditor.jsx';
import TextField from './TextField.jsx';
import ListInput from './ListInput.jsx';
import { emptyExperience } from '../../lib/profile.js';

export default function ExperienceSection({ experience, onChange }) {
  return (
    <ListEditor
      title="Experience"
      itemName="Job"
      items={experience}
      onChange={onChange}
      newItem={emptyExperience}
      renderItem={(item, updateField) => (
        <>
          <div className="grid-2">
            <TextField
              label="Job title"
              value={item.title}
              onChange={(v) => updateField('title', v)}
            />
            <TextField
              label="Company"
              value={item.company}
              onChange={(v) => updateField('company', v)}
            />
            <TextField
              label="Location"
              value={item.location}
              onChange={(v) => updateField('location', v)}
            />
            <TextField
              label="Start"
              value={item.startDate}
              onChange={(v) => updateField('startDate', v)}
              placeholder="Jun 2024"
            />
            <TextField
              label="End"
              value={item.endDate}
              onChange={(v) => updateField('endDate', v)}
              placeholder="Present"
            />
          </div>
          <ListInput
            label="What you did"
            value={item.bullets}
            onChange={(bullets) => updateField('bullets', bullets)}
            separator={'\n'}
            hint="One bullet point per line."
          />
        </>
      )}
    />
  );
}
