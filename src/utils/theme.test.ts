import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getStoredTheme,
  resolveInitialTheme,
  saveThemeChoice,
  THEME_STORAGE_KEY,
} from './theme';

describe('theme utilities', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  function setupMockWindow(storedValue: string | null, prefersDark: boolean) {
    const store = new Map<string, string>();
    if (storedValue !== null) {
      store.set(THEME_STORAGE_KEY, storedValue);
    }

    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      matchMedia: () => ({
        matches: prefersDark,
      }),
    };
  }

  it('follows device theme on first visit when nothing is stored', () => {
    setupMockWindow(null, true);
    expect(resolveInitialTheme()).toBe('dark');

    setupMockWindow(null, false);
    expect(resolveInitialTheme()).toBe('light');
  });

  it('prefers saved manual choice over device theme', () => {
    setupMockWindow('light', true);
    expect(resolveInitialTheme()).toBe('light');

    saveThemeChoice('dark');
    expect(getStoredTheme()).toBe('dark');
    expect(resolveInitialTheme()).toBe('dark');
  });
});
