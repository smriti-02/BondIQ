import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (next: ThemePreference) => void;
  chartPalette: {
    grid: string;
    axis: string;
    primary: string;
    secondary: string;
    tertiary: string;
    accent: string;
    tooltipBg: string;
    tooltipBorder: string;
    tooltipText: string;
  };
}

const STORAGE_KEY = 'bondiq-theme';
const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'light'; // Default to light mode for first-time users
  });

  const [systemDark, setSystemDark] = useState<boolean>(resolveSystemDark);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const setTheme = (next: ThemePreference) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const chartPalette = useMemo(
    () =>
      resolvedTheme === 'dark'
        ? {
            grid: '#31443E',
            axis: '#A1B3AB',
            primary: '#8EC1A8',
            secondary: '#6ED2A4',
            tertiary: '#E8B861',
            accent: '#7DB5C9',
            tooltipBg: '#1E2C28',
            tooltipBorder: '#31443E',
            tooltipText: '#EFF3F1',
          }
        : {
            grid: '#E6E1D6',
            axis: '#5D6962',
            primary: '#183C35',
            secondary: '#156F4B',
            tertiary: '#80A995',
            accent: '#8F5F14',
            tooltipBg: '#FFFFFF',
            tooltipBorder: '#DFD9CD',
            tooltipText: '#252D29',
          },
    [resolvedTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, chartPalette }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
