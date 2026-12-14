import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import Loading from '../components/Loading.jsx';

// For /login and /register: logged-in users don't need these pages.
// Right after a successful login this is also what sends the user on —
// back to the page they wanted, or to the dashboard.
export default function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (user) {
    const destination = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return children;
}
