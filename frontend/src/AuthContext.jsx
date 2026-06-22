import { createContext, useContext, useState, useCallback, useEffect } from 'react';

const AuthContext = createContext(null);

function parseJwtPayload(token) {
  try {
    const base64 = token.split('.')[1];
    if (!base64) return null;
    const json = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenValid(token) {
  if (!token) return false;
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return false;
  // Margen de 10 segundos para evitar race conditions
  return payload.exp * 1000 > Date.now() + 10_000;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      const stored = localStorage.getItem('sf_token');
      if (!isTokenValid(stored)) {
        localStorage.removeItem('sf_token');
        localStorage.removeItem('sf_user');
        return null;
      }
      return stored;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('sf_user');
      return stored && stored !== 'undefined' ? JSON.parse(stored) : null;
    } catch {
      localStorage.removeItem('sf_user');
      return null;
    }
  });

  useEffect(() => {
    if (!token) return;
    const payload = parseJwtPayload(token);
    if (!payload?.exp) return;

    const msUntilExpiry = payload.exp * 1000 - Date.now();
    if (msUntilExpiry <= 0) { signOut(); return; }

    const timer = setTimeout(() => {
      signOut();
    }, msUntilExpiry);

    return () => clearTimeout(timer);
  }, [token]);

  const signIn = useCallback((tkn, usr) => {
    localStorage.setItem('sf_token', tkn);
    localStorage.setItem('sf_user', JSON.stringify(usr));
    setToken(tkn);
    setUser(usr);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('sf_token');
    localStorage.removeItem('sf_user');
    localStorage.removeItem('sf_order_ids');
    setToken(null);
    setUser(null);
  }, []);

  const isAdmin = user?.role === 'ADMIN';

  return (
    <AuthContext.Provider value={{ user, token, isAdmin, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
