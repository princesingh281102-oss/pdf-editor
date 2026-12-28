import { useCallback, useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, Info, Loader2 } from 'lucide-react';
import { AboutPanel, useAboutDismiss } from './AboutPanel';
import { ThemeToggle } from './ThemeToggle';
import { UniverseBackdrop } from './UniverseBackdrop';
import type { ThemeMode } from '../utils/theme';

interface DropZoneProps {
  isLoading: boolean;
  error: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onFileSelected: (file: File) => void;
  onDismissError: () => void;
}

function getNextStepHint(errorMessage: string): string {
  if (/password/i.test(errorMessage)) {
    return 'Try unlocking the PDF in a viewer or saving an unencrypted copy, then open it again.';
  }
  if (/empty/i.test(errorMessage)) {
    return 'Try choosing another PDF file that contains at least one page.';
  }
  if (/not a pdf/i.test(errorMessage)) {
    return 'Try selecting a file with a .pdf extension.';
  }
  if (/damaged|invalid|header/i.test(errorMessage)) {
    return 'Try re-downloading the PDF or exporting a fresh copy from the original app.';
  }
  return 'Try opening a different PDF file or refreshing the page.';
}

export function DropZone({
  isLoading,
  error,
  theme,
  onToggleTheme,
  onFileSelected,
  onDismissError,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const aboutContainerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const aboutPanelId = useId();
  const aboutTooltipId = useId();
  const closeAbout = useCallback(() => setIsAboutOpen(false), []);

  useAboutDismiss(isAboutOpen, aboutContainerRef, closeAbout);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="relative flex min-h-full flex-col overflow-hidden bg-[#F4F4FC] text-[#14132E] transition-colors dark:bg-[#14132E] dark:text-[#F4F4FC]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <UniverseBackdrop />

      {/* Header */}
      <header className="relative z-10 shrink-0">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-8">
          <span className="text-lg font-extrabold tracking-tight text-[#2B2A6F] dark:text-white">
            KagazPDF
          </span>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </header>

      {/* Main landing area */}
      <main className="relative z-10 flex flex-1 items-center">
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-8 sm:py-10">
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-12">
            {/* Left column */}
            <div>
              <h1 className="text-[2rem] leading-[1.08] font-extrabold tracking-tight text-[#2B2A6F] sm:text-5xl dark:text-white">
                Your PDF stays
                <br />
                with you.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#4C4B76] sm:mt-5 sm:text-base dark:text-[#D5D4F0]">
                View and download right in your browser.
                <br />
                Free, no sign-up.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#B42318]/40 bg-white p-3.5 text-xs leading-relaxed text-[#14132E] sm:text-sm dark:border-[#F97066]/45 dark:bg-[#1E1C42] dark:text-[#F4F4FC]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318] dark:text-[#FDA29B]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#912018] dark:text-[#FDA29B]">
                      What happened: {error}
                    </p>
                    <p className="mt-1 text-[#4C4B76] dark:text-[#D5D4F0]">
                      Next step: {getNextStepHint(error)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissError}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:text-[#FFC233] dark:hover:bg-[#14132E] dark:focus-visible:outline-[#FFC233]"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            {/* Right column: paper card with tilted yellow sheet behind it */}
            <div className="relative mx-auto w-full max-w-[350px] py-2 sm:max-w-[380px]">
              <div
                aria-hidden="true"
                className="absolute inset-x-1 inset-y-2 translate-x-1 translate-y-1 rotate-[4.5deg] rounded-[22px] bg-[#FFC233]"
              />

              <div className="relative rounded-[20px] bg-white p-5 shadow-[0_14px_34px_rgba(43,42,111,0.08)] sm:p-6 dark:border dark:border-[#35336D] dark:bg-[#1E1C42] dark:shadow-[0_14px_34px_rgba(0,0,0,0.4)]">
                <div
                  className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition-colors sm:py-14 ${
                    isDragging
                      ? 'border-[#2B2A6F] bg-[#2B2A6F]/5 dark:border-[#FFC233] dark:bg-[#FFC233]/10'
                      : 'border-[#C7C6E6] dark:border-[#4B498A]'
                  }`}
                >
                  <p className="text-lg font-bold text-[#2B2A6F] sm:text-xl dark:text-white">
                    {isLoading
                      ? 'Opening PDF...'
                      : isDragging
                        ? 'Drop your PDF to open it'
                        : 'Drop your PDF here'}
                  </p>
                  <p className="mt-1.5 text-xs text-[#6B6A94] sm:text-sm dark:text-[#B9B8DF]">
                    or pick one from your device
                  </p>
                </div>

                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleInputChange}
                  className="sr-only"
                  aria-label="Choose a PDF file"
                  disabled={isLoading}
                />

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => inputRef.current?.click()}
                  className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2B2A6F] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#22215B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] disabled:cursor-not-allowed disabled:opacity-60 sm:mt-5 dark:bg-[#FFC233] dark:text-[#14132E] dark:hover:bg-[#FFD05C] dark:focus-visible:outline-[#FFC233]"
                >
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isLoading ? 'Loading...' : 'Open PDF'}</span>
                </button>

                <p className="mt-3.5 text-center text-xs text-[#6B6A94] sm:mt-4 dark:text-[#B9B8DF]">
                  Files never leave your device
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Fixed subtle bottom-right About trigger */}
      <div
        ref={aboutContainerRef}
        className="fixed right-3 bottom-3 z-30 sm:right-5 sm:bottom-5"
      >
        <div title="About and source code" className="group relative flex">
          <button
            type="button"
            onClick={() => setIsAboutOpen((open) => !open)}
            aria-label="About and source code"
            aria-expanded={isAboutOpen}
            aria-controls={aboutPanelId}
            aria-describedby={!isAboutOpen ? aboutTooltipId : undefined}
            title="About and source code"
            className={`peer inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full border-0 bg-transparent outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:focus-visible:outline-[#FFC233] ${
              isAboutOpen
                ? 'text-[#2B2A6F]/80 dark:text-[#E2E1F7]/80'
                : 'text-[#2B2A6F]/35 hover:text-[#2B2A6F]/80 focus-visible:text-[#2B2A6F]/80 dark:text-[#E2E1F7]/35 dark:hover:text-[#E2E1F7]/80 dark:focus-visible:text-[#E2E1F7]/80'
            }`}
          >
            <Info className="h-4 w-4 shrink-0" />
          </button>
          {!isAboutOpen && (
            <span
              id={aboutTooltipId}
              role="tooltip"
              className="pointer-events-none absolute right-0 bottom-full z-30 mb-2 rounded-lg bg-[#14132E] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 peer-focus-visible:opacity-100 dark:border dark:border-[#343269] dark:bg-[#232152]"
            >
              About and source code
            </span>
          )}
        </div>

        {isAboutOpen && (
          <AboutPanel
            id={aboutPanelId}
            onClose={closeAbout}
            placement="top"
            className="right-0 w-[min(20rem,calc(100vw-1.5rem))]"
          />
        )}
      </div>
    </div>
  );
}
