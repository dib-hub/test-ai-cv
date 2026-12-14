import { useState } from 'react';
import Alert from './Alert.jsx';

// Shared form for Login and Register.
// `onSubmit(email, password)` should throw an Error if the server says no.
export default function AuthForm({ title, submitLabel, onSubmit, passwordAutoComplete, children }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    // Quick checks in the browser — the server checks again anyway.
    if (!email.trim()) return setError('Please enter your email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');

    setSubmitting(true);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      setError(err.message);
      // Only on failure: on success GuestRoute redirects and this form unmounts.
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <h1>{title}</h1>

        <label className="field">
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="field">
          Password
          <input
            type="password"
            autoComplete={passwordAutoComplete}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
          <span className="field__hint">At least 8 characters.</span>
        </label>

        <Alert>{error}</Alert>

        <button className="btn btn--primary" type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : submitLabel}
        </button>

        {children}
      </form>
    </main>
  );
}
