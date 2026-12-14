import { useState } from 'react';

// The version's title as an <h1>, with a Rename button that swaps it for an input.
// `onSave(newTitle)` is async; we close the input only when saving worked.
export default function EditableTitle({ title, onSave, disabled }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);

  function startEditing() {
    setDraft(title);
    setEditing(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const ok = await onSave(draft.trim());
    if (ok) setEditing(false);
  }

  if (!editing) {
    return (
      <div className="editable-title">
        <h1>{title || 'Untitled CV'}</h1>
        <button type="button" className="btn btn--ghost btn--small" onClick={startEditing}>
          Rename
        </button>
      </div>
    );
  }

  return (
    <form className="editable-title" onSubmit={handleSubmit}>
      <label className="visually-hidden" htmlFor="version-title">
        CV title
      </label>
      <input
        id="version-title"
        className="editable-title__input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={120}
        required
        autoFocus
      />
      <button type="submit" className="btn btn--primary btn--small" disabled={disabled}>
        Save
      </button>
      <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(false)}>
        Cancel
      </button>
    </form>
  );
}
