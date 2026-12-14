import { useState } from 'react';

// A generic "list of items" editor with Add and Remove buttons.
// You tell it how to draw one item with `renderItem(item, updateField)`.
//
// <ListEditor
//   title="Education"
//   items={profile.education}
//   onChange={(education) => update('education', education)}
//   newItem={emptyEducation}
//   renderItem={(item, updateField) => <TextField ... />}
// />
export default function ListEditor({
  title,
  itemName = title,
  items,
  onChange,
  newItem,
  renderItem,
}) {
  // One random id per row, so React keeps each row's state with the right row when one is removed.
  const [ids, setIds] = useState(() => items.map(() => Math.random()));

  function addItem() {
    onChange([...items, { ...newItem }]);
    setIds([...ids, Math.random()]);
  }

  function removeItem(index) {
    onChange(items.filter((_, i) => i !== index));
    setIds(ids.filter((_, i) => i !== index));
  }

  // Change one field of the item at `index`.
  function updateField(index, field, value) {
    onChange(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  return (
    <section className="card profile-section">
      <h2>{title}</h2>

      {items.length === 0 && <p className="muted">Nothing added yet.</p>}

      {items.map((item, index) => (
        <fieldset key={ids[index]} className="list-item">
          <legend>
            {itemName} {index + 1}
          </legend>
          {renderItem(item, (field, value) => updateField(index, field, value))}
          <button type="button" className="btn btn--danger" onClick={() => removeItem(index)}>
            Remove {itemName.toLowerCase()}
          </button>
        </fieldset>
      ))}

      <button type="button" className="btn btn--ghost" onClick={addItem}>
        + Add {itemName.toLowerCase()}
      </button>
    </section>
  );
}
