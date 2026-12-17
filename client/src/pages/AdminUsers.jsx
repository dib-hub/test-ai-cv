import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate } from '../lib/format.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';

// Admin portal home: every registered user.
export default function AdminUsers() {
  useNoIndex();
  usePageTitle('Admin · Users');

  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/admin/users')
      .then((data) => setUsers(data.users))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main className="admin">
      <h1>Registered users</h1>
      {users && <p className="muted">{users.length} accounts, newest first.</p>}

      {!users && !error && <Loading text="Loading users…" />}
      <Alert>{error}</Alert>

      {users && (
        <div className="admin__table-wrap card">
          <table className="admin__table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Name on CV</th>
                <th>CV versions</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <Link to={`/admin/users/${user.id}`}>{user.email}</Link>
                    {user.role === 'admin' && <span className="admin__badge">admin</span>}
                  </td>
                  <td>{user.name || <span className="muted">No profile yet</span>}</td>
                  <td>{user.versionCount}</td>
                  <td>{formatDate(user.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
