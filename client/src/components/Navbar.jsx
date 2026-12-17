import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Navbar() {
  const { user, loading } = useAuth();

  return (
    <header className="nav">
      <Link to="/" className="logo">
        AI CV Parser
      </Link>

      {/* Render nothing on the right until we know if someone is logged in (no flicker). */}
      {!loading && (
        <nav className="nav__links" aria-label="Main">
          {user ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/upload">Upload CV</NavLink>
              <NavLink to="/analyze">ATS check</NavLink>
              <NavLink to="/tailor">Tailor to a job</NavLink>
              <NavLink to="/profile">Profile</NavLink>
              <NavLink to="/account">Account</NavLink>
              {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
              <span className="nav__email">{user.email}</span>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/register" className="btn btn--primary">
                Register
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
