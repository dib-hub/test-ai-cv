// Small loading message. `role="status"` + `aria-live="polite"` let screen readers
// announce it without interrupting what they are reading.
export default function Loading({ text = 'Loading…' }) {
  return (
    <p className="loading" role="status" aria-live="polite">
      {text}
    </p>
  );
}
