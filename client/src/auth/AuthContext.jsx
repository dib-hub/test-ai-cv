import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

// Holds the logged-in user for the whole app.
// The auth cookie is httpOnly, so we can't read it in JS — we ask the server "who am I?" instead.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      // 401 just means "not logged in" — not an error worth showing.
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(data.user);
  }

  async function register(email, password) {
    const data = await api('/auth/register', { method: 'POST', body: { email, password } });
    setUser(data.user);
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
  }

  const value = { user, loading, login, register, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Usage: const { user, login } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
