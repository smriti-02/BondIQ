import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthTokenProvider, setUnauthorizedHandler } from '../api/client';
import { useTheme, type ThemePreference } from './ThemeContext';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: 'USER' | 'DEMO';
  themePreference: ThemePreference;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  login: (payload: { email: string; password: string; rememberSession?: boolean }) => Promise<void>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  updateThemePreference: (pref: ThemePreference) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const { setTheme } = useTheme();

  const applySession = useCallback(
    (token: string, nextUser: AuthUser, syncTheme = false) => {
      setAccessToken(token);
      setUser(nextUser);
      setAuthTokenProvider(() => token);
      if (syncTheme && nextUser.themePreference) {
        // Respect explicit local choice if already chosen, otherwise apply user profile theme
        try {
          if (!localStorage.getItem('bondiq-theme')) {
            setTheme(nextUser.themePreference);
          }
        } catch {
          setTheme(nextUser.themePreference);
        }
      }
    },
    [setTheme]
  );

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setAuthTokenProvider(() => null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      try {
        const refreshed = await api.refresh();
        applySession(refreshed.accessToken, refreshed.user);
        return refreshed.accessToken;
      } catch {
        clearSession();
        return null;
      }
    });
  }, [applySession, clearSession]);

  useEffect(() => {
    let active = true;
    api
      .refresh()
      .then((res) => {
        if (!active) return;
        applySession(res.accessToken, res.user, true);
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });
    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = async (payload: {
    email: string;
    password: string;
    rememberSession?: boolean;
  }) => {
    const res = await api.login(payload);
    applySession(res.accessToken, res.user, true);
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => {
    const res = await api.register(payload);
    applySession(res.accessToken, res.user, false);
  };

  const loginDemo = async () => {
    const res = await api.loginDemo();
    applySession(res.accessToken, res.user, false);
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      clearSession();
    }
  };

  const updateThemePreference = async (pref: ThemePreference) => {
    setTheme(pref);
    if (user) {
      try {
        const res = await api.updatePreferences({ themePreference: pref });
        setUser(res.user);
      } catch {
        // local preference already applied
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isInitializing,
        isAuthenticated: Boolean(user && accessToken),
        login,
        register,
        loginDemo,
        logout,
        updateThemePreference,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
