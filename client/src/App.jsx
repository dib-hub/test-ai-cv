import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />

      {/* v1: /login, /register and protected routes (wrapped in <ProtectedRoute>) go here */}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
