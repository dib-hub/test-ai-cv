import { Link } from 'react-router-dom';
import { useNoIndex } from '../hooks/useNoIndex.js';

export default function NotFound() {
  useNoIndex();

  return (
    <main className="page not-found">
      <h1>404</h1>
      <p>We couldn't find that page.</p>
      <Link className="btn btn--primary" to="/">
        Back home
      </Link>
    </main>
  );
}
