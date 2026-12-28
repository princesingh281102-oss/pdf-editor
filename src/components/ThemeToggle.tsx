import type { ThemeMode } from '../utils/theme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  compactOnMobile?: boolean;
}

export function ThemeToggle({
  theme,
  onToggle,
  compactOnMobile = false,
}: ThemeToggleProps) {
  const isDark = theme === 'dark';
  const fullLabel = isDark ? 'Light mode' : 'Dark mode';
  const shortLabel = isDark ? 'Light' : 'Dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-[#FFC233] bg-white/70 px-3 text-xs font-semibold whitespace-nowrap text-[#2B2A6F] outline-none transition-colors hover:bg-[#FFC233]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:px-4 dark:bg-transparent dark:text-white dark:hover:bg-[#FFC233]/15 dark:focus-visible:outline-[#FFC233]"
    >
      {compactOnMobile ? (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{fullLabel}</span>
        </>
      ) : (
        <span>{fullLabel}</span>
      )}
    </button>
  );
}
