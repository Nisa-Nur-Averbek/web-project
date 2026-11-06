import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
      return data;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => { refresh().finally(() => setLoading(false)); }, [refresh]);

  const value = useMemo(() => ({
    user, loading, refresh,
    async login(email, password) {
      await api.post('/auth/login', { email, password });
      return refresh();
    },
    async register(payload) {
      await api.post('/auth/register', payload);
      return refresh();
    },
    async logout() {
      try { await api.post('/auth/logout'); } finally { setUser(null); }
    },
  }), [user, loading, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const homeFor = (user) =>
  user?.role === 'SUPERADMIN' ? '/yonetim' : user?.role === 'ASSOCIATION_MANAGER' ? '/dernek-paneli' : '/panel/profil';
