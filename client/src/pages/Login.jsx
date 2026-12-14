import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import AuthForm from '../components/AuthForm.jsx';

export default function Login() {
  useNoIndex();
  usePageTitle('Log in');
  const { login } = useAuth();

  // Once `user` is set, <GuestRoute> redirects us to the dashboard (or wherever we came from).
  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      onSubmit={login}
      passwordAutoComplete="current-password"
    >
      <p className="form__switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthForm>
  );
}
