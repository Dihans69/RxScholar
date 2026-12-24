import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const THEME_STORAGE_KEY = 'rxscholar_theme';
const LEGACY_STORAGE_KEY = 'theme';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSavedTheme(): Theme {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
  } catch (err) {
    console.warn('Unable to access localStorage for theme:', err);
  }
  return 'light';
}

function applyThemeToDOM(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const body = document.body;

  if (theme === 'dark') {
    root.classList.add('dark');
    if (body) body.classList.add('dark');
  } else {
    root.classList.remove('dark');
    if (body) body.classList.remove('dark');
  }
  root.setAttribute('data-theme', theme);
  if (body) body.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;

  // Dispatch custom event for canvas/3D/chart listeners
  try {
    window.dispatchEvent(new CustomEvent('rxscholar-theme-changed', { detail: { theme } }));
  } catch {
    // Ignore in non-browser environments
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(getSavedTheme);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(THEME_STORAGE_KEY, t);
        localStorage.setItem(LEGACY_STORAGE_KEY, t);
      }
    } catch (err) {
      console.warn('Failed to save theme in localStorage:', err);
    }
    applyThemeToDOM(t);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === 'light' ? 'dark' : 'light';
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(THEME_STORAGE_KEY, next);
          localStorage.setItem(LEGACY_STORAGE_KEY, next);
        }
      } catch (err) {
        console.warn('Failed to save theme in localStorage:', err);
      }
      applyThemeToDOM(next);
      return next;
    });
  }, []);

  // Initial apply and sync
  useEffect(() => {
    applyThemeToDOM(theme);
  }, [theme]);

  // Listen to cross-tab changes in localStorage
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY || e.key === LEGACY_STORAGE_KEY) {
        if (e.newValue === 'dark' || e.newValue === 'light') {
          setThemeState(e.newValue);
          applyThemeToDOM(e.newValue);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

