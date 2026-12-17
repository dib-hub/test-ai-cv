import ProtectedRoute from './ProtectedRoute.jsx';
import { useAuth } from './AuthContext.jsx';
import NotFound from '../pages/NotFound.jsx';

// Admins only. Logged-out visitors go to /login (via ProtectedRoute);
// logged-in non-admins see the normal 404 page.
// This only hides the pages: the real check is requireAdmin on the server.
export default function AdminRoute({ children }) {
  const { user } = useAuth();

  return <ProtectedRoute>{user?.role === 'admin' ? children : <NotFound />}</ProtectedRoute>;
}
