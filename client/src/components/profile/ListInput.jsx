import { useState } from 'react';

// Edits an array of strings as plain text.
//   separator=","  → "React, Node, SQL"     (skills, tech)
//   separator="\n" → one item per line      (experience bullets)
// While you type we only change the local text, so commas and new lines feel normal.
// When you leave the field (blur) we hand a clean array (trimmed, no empty items) to the parent.
function toList(text, separator) {
  return text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function ListInput({ label, value, onChange, separator = ',', hint }) {
  const joiner = separator === ',' ? ', ' : separator;
  const [text, setText] = useState(value.join(joiner));
  const multiline = separator === '\n';
  const Input = multiline ? 'textarea' : 'input';

  function save() {
    onChange(toList(text, separator));
  }

  // In a one-line input, Enter would submit the form before we save, so save instead.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !multiline) {
      event.preventDefault();
      save();
    }
  }

  return (
    <label className="field">
      {label}
      <Input
        type={multiline ? undefined : 'text'}
        rows={multiline ? 4 : undefined}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={handleKeyDown}
      />
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}
