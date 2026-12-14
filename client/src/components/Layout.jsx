import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

// Shared frame for every page: navbar on top, the current page below.
export default function Layout() {
  return (
    <div className="page">
      <Navbar />
      <Outlet />
    </div>
  );
}
