import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import AuthForm from '../components/AuthForm.jsx';

export default function Register() {
  useNoIndex();
  usePageTitle('Register');
  const { register } = useAuth();

  // Registering also logs you in, so <GuestRoute> takes us to the dashboard.
  return (
    <AuthForm
      title="Create your account"
      submitLabel="Register"
      onSubmit={register}
      passwordAutoComplete="new-password"
    >
      <p className="form__switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthForm>
  );
}
