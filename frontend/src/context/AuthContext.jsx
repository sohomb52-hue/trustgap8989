import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setCsrfToken, trustgapApi } from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [backendStatus, setBackendStatus] = useState('checking'); // 'checking' | 'connected' | 'unreachable'
  const [sandboxMode, setSandboxMode] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkSessionAndBackend = useCallback(async (signal) => {
    setLoading(true);
    try {
      await trustgapApi.checkHealth(signal);
      setBackendStatus('connected');
      try {
        const me = await trustgapApi.me(signal);
        setUser(me?.user || null);
      } catch {
        setUser(null);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setBackendStatus('unreachable');
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkSessionAndBackend(controller.signal);
    return () => controller.abort();
  }, [checkSessionAndBackend]);

  const login = async (email, password) => {
    const res = await trustgapApi.login({ email, password });
    setCsrfToken(res.csrf_token);
    setUser(res.user);
    setSandboxMode(false);
    return res;
  };

  const register = async (email, displayName, password) => {
    const res = await trustgapApi.register({
      email,
      display_name: displayName,
      password,
    });
    setCsrfToken(res.csrf_token);
    setUser(res.user);
    setSandboxMode(false);
    return res;
  };

  const logout = async () => {
    try {
      await trustgapApi.logout();
    } finally {
      setCsrfToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        backendStatus,
        sandboxMode,
        setSandboxMode,
        refreshConnection: () => checkSessionAndBackend(),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
