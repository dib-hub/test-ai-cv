import { useState } from 'react';
import Alert from './Alert.jsx';

const MAX_BYTES = 2 * 1024 * 1024; // same 2 MB limit as the server
const ALLOWED = ['.pdf', '.docx'];

// Checks the file before uploading, so students get instant feedback.
// The server checks again: never trust the browser alone.
function checkFile(file) {
  const name = file.name.toLowerCase();
  if (!ALLOWED.some((ext) => name.endsWith(ext))) {
    return 'Only PDF and DOCX files are supported.';
  }
  if (file.size > MAX_BYTES) {
    return 'This file is larger than 2 MB. Please upload a smaller file.';
  }
  return '';
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// A file picker that also accepts drag-and-drop.
// The whole zone is a <label> for the (visually hidden) input, so clicking it,
// or tabbing to it and pressing Enter/Space, opens the normal file dialog.
// onSelect(file) gets a valid File, or null when the choice was rejected.
export default function FileDrop({ file, onSelect, disabled = false }) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  function choose(chosen) {
    if (!chosen) return;
    const problem = checkFile(chosen);
    setError(problem);
    onSelect(problem ? null : chosen);
  }

  function handleDrop(event) {
    event.preventDefault(); // stop the browser from opening the file
    setDragging(false);
    if (!disabled) choose(event.dataTransfer.files[0]);
  }

  return (
    <div>
      <label
        className={`file-drop${dragging ? ' file-drop--active' : ''}`}
        onDragOver={(event) => {
          event.preventDefault(); // needed, otherwise drop never fires
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input
          className="visually-hidden"
          type="file"
          accept=".pdf,.docx"
          disabled={disabled}
          onChange={(event) => {
            choose(event.target.files[0]);
            event.target.value = ''; // lets the same file be picked again
          }}
        />
        <strong>Choose a file</strong> or drag it here
        <span className="file-drop__hint">PDF or DOCX, up to 2 MB</span>
        {file && (
          <span className="file-drop__file">
            {file.name} · {formatSize(file.size)}
          </span>
        )}
      </label>

      {error && (
        <div className="file-drop__error">
          <Alert>{error}</Alert>
        </div>
      )}
    </div>
  );
}
