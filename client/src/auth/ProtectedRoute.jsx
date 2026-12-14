import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import Loading from '../components/Loading.jsx';

// Only logged-in users get through. Everyone else goes to /login,
// and we remember where they were heading so we can send them back after.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  return children;
}
