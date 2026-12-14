import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';

export default function Account() {
  useNoIndex();
  usePageTitle('Account');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    navigate('/'); // leave the private page first, so we don't bounce to /login
    await logout();
  }

  return (
    <main className="account">
      <h1>Account</h1>
      <p className="muted">Signed in as {user.email}</p>

      <ChangePasswordForm />

      <section className="card">
        <h2>Log out</h2>
        <p className="muted">You'll need your email and password to log back in.</p>
        <button className="btn btn--ghost" type="button" onClick={handleLogout}>
          Log out
        </button>
      </section>
    </main>
  );
}
