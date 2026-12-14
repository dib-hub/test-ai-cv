// Small loading message. `role="status"` lets screen readers announce it.
export default function Loading({ text = 'Loading…' }) {
  return (
    <p className="loading" role="status">
      {text}
    </p>
  );
}
