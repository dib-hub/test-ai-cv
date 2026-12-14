import { useState } from 'react';

// Same placeholder pattern as the server. The server only says *whether* a rewrite
// has placeholders; we re-derive them here because we need their positions to render inputs.
const PLACEHOLDER = /\[[^\]\n]+\]/;

// Splitting with a capture group keeps the placeholders in the result:
// "Cut load time by [%] using React" → ["Cut load time by ", "[%]", " using React"]
// so every odd index is a placeholder the user has to fill in.
const SPLIT_ON_PLACEHOLDERS = new RegExp(`(${PLACEHOLDER.source})`);

function isPlaceholder(index) {
  return index % 2 === 1;
}

// One AI suggestion: original vs rewrite, with Accept / Reject.
// status: 'pending' | 'accepted' | 'rejected'
export default function SuggestionCard({ suggestion, status, onAccept, onReject, onUndo }) {
  const { original, rewrite, reason, blocked, blockedReason } = suggestion;
  const parts = rewrite.split(SPLIT_ON_PLACEHOLDERS);
  // What the user typed into each placeholder, by part index.
  const [values, setValues] = useState({});

  const allFilled = parts.every((part, i) => !isPlaceholder(i) || values[i]?.trim());
  // The text we apply: the rewrite with every placeholder replaced by what was typed.
  const finalText = parts
    .map((part, i) => (isPlaceholder(i) ? (values[i] ?? '').trim() : part))
    .join('');

  // Accepted or rejected cards collapse to one line, with a way to change your mind.
  if (status !== 'pending') {
    return (
      <li className={`suggestion suggestion--${status}`}>
        <span>
          {status === 'accepted' ? '✓ Accepted' : '✕ Rejected'}:{' '}
          <span className="muted">{original}</span>
        </span>
        <button className="btn btn--ghost btn--small" type="button" onClick={onUndo}>
          Undo
        </button>
      </li>
    );
  }

  return (
    <li className="card suggestion">
      <div className="suggestion__compare">
        <div>
          <h3>Original</h3>
          <p>{original}</p>
        </div>
        <div>
          <h3>Rewrite</h3>
          <p>
            {/* Placeholders become small inputs so the AI never invents a number for you. */}
            {parts.map((part, i) =>
              isPlaceholder(i) ? (
                <input
                  key={i}
                  className="placeholder-input"
                  aria-label={`Fill in ${part}`}
                  placeholder={part}
                  value={values[i] ?? ''}
                  onChange={(e) => setValues({ ...values, [i]: e.target.value })}
                  disabled={blocked}
                />
              ) : (
                part
              ),
            )}
          </p>
        </div>
      </div>

      <p className="small muted">Why: {reason}</p>
      {blocked && <p className="suggestion__blocked small">Blocked: {blockedReason}</p>}
      {!blocked && !allFilled && (
        <p className="small muted">Fill in every box with your real details to accept.</p>
      )}

      <div className="suggestion__actions">
        <button
          className="btn btn--primary btn--small"
          type="button"
          onClick={() => onAccept(finalText)}
          disabled={blocked || !allFilled}
        >
          Accept
        </button>
        <button className="btn btn--ghost btn--small" type="button" onClick={onReject}>
          Reject
        </button>
      </div>
    </li>
  );
}
