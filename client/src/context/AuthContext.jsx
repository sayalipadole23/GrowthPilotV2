import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingActivationToken, setPendingActivationToken] = useState(null);

  const checkAuth = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async ({ identifier, password, rememberMe }) => {
    const { data } = await api.post('/auth/login', { identifier, password, rememberMe });
    if (data.requiresActivation) {
      setPendingActivationToken(data.activationToken);
      return { requiresActivation: true, activationToken: data.activationToken };
    }
    setUser(data.user);
    setPendingActivationToken(null);
    return { user: data.user };
  };

  const activateAccount = async (payload) => {
    const { data } = await api.post('/auth/activate', payload);
    setUser(data.user);
    setPendingActivationToken(null);
    return data.user;
  };

  const signup = async (payload) => {
    const { data } = await api.post('/auth/signup', payload);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    setUser(null);
    setPendingActivationToken(null);
  };

  const updateUser = (nextUser) => {
    setUser((prev) => (typeof nextUser === 'function' ? nextUser(prev) : nextUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSuperadmin: user?.role === 'superadmin',
        pendingActivationToken,
        setPendingActivationToken,
        login,
        activateAccount,
        signup,
        logout,
        checkAuth,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
