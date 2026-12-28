import { useCallback, useEffect, useState } from 'react';
import { subscribeMediaQueryChange } from '../utils/browserCompat';
import {
  applyThemeToDocument,
  getStoredTheme,
  resolveInitialTheme,
  saveThemeChoice,
  type ThemeMode,
} from '../utils/theme';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    return subscribeMediaQueryChange(mq, (matches) => {
      // Follow device theme only if the user has not saved a manual choice.
      if (getStoredTheme() === null) {
        setTheme(matches ? 'dark' : 'light');
      }
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveThemeChoice(next);
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
