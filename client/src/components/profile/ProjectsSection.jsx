import ListEditor from './ListEditor.jsx';
import TextField from './TextField.jsx';
import ListInput from './ListInput.jsx';
import { emptyProject } from '../../lib/profile.js';

export default function ProjectsSection({ projects, onChange }) {
  return (
    <ListEditor
      title="Projects"
      itemName="Project"
      items={projects}
      onChange={onChange}
      newItem={emptyProject}
      renderItem={(item, updateField) => (
        <>
          <div className="grid-2">
            <TextField
              label="Project name"
              value={item.name}
              onChange={(v) => updateField('name', v)}
            />
            <TextField
              label="Link"
              value={item.link}
              onChange={(v) => updateField('link', v)}
              placeholder="https://…"
            />
          </div>
          <TextField
            label="Description"
            value={item.description}
            onChange={(v) => updateField('description', v)}
            multiline
          />
          <ListInput
            label="Tech used"
            value={item.tech}
            onChange={(tech) => updateField('tech', tech)}
            separator=","
            hint="Separate with commas, e.g. React, Firebase"
          />
        </>
      )}
    />
  );
}
