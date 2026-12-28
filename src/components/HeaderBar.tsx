import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { ExternalLink, FilePlus2, Info, Loader2, PanelLeft, X } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import type { ThemeMode } from '../utils/theme';

interface HeaderBarProps {
  fileName: string;
  currentPage: number;
  totalPages: number;
  theme: ThemeMode;
  isSidebarOpen: boolean;
  isExporting: boolean;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onOpenNewFile: (file: File) => void;
  onDownload: () => void;
}

export function HeaderBar({
  fileName,
  currentPage,
  totalPages,
  theme,
  isSidebarOpen,
  isExporting,
  onToggleTheme,
  onToggleSidebar,
  onOpenNewFile,
  onDownload,
}: HeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const aboutPanelId = useId();

  useEffect(() => {
    if (!isAboutOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setIsAboutOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsAboutOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isAboutOpen]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenNewFile(file);
    }
    e.target.value = '';
  };

  return (
    <header
      ref={headerRef}
      className="relative z-30 shrink-0 border-b border-[#E2E1F4] bg-[#F4F4FC] transition-colors dark:border-[#24224F] dark:bg-[#14132E]"
    >
      <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: mobile thumbnails drawer button + KagazPDF wordmark */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isSidebarOpen ? 'Hide thumbnails' : 'Show thumbnails'}
            aria-expanded={isSidebarOpen}
            title={isSidebarOpen ? 'Hide thumbnails' : 'Show thumbnails'}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[#2B2A6F] transition-colors hover:bg-[#2B2A6F]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] md:hidden dark:text-white dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
          >
            <PanelLeft className="h-5 w-5" />
          </button>

          <span className="truncate text-base font-extrabold tracking-tight text-[#2B2A6F] sm:text-lg dark:text-white">
            KagazPDF
          </span>
        </div>

        {/* Center: document name (desktop) */}
        <div className="hidden min-w-0 flex-1 justify-center px-4 md:flex">
          <p
            className="max-w-md truncate text-sm font-medium text-[#4C4B76] dark:text-[#D5D4F0]"
            title={fileName}
          >
            {fileName}
          </p>
        </div>

        {/* Right: Open + Theme Toggle + About (desktop/sm+) + Primary Download CTA */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Open another PDF file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Open another PDF"
            aria-label="Open another PDF"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-[#D4D3EC] bg-white/70 px-2.5 text-xs font-semibold text-[#2B2A6F] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:px-3.5 dark:border-[#343269] dark:bg-transparent dark:text-[#E2E1F7] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Open</span>
          </button>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} compactOnMobile />

          <button
            type="button"
            onClick={() => setIsAboutOpen((open) => !open)}
            aria-label="About KagazPDF"
            aria-expanded={isAboutOpen}
            aria-controls={aboutPanelId}
            title="About KagazPDF"
            className={`hidden min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:inline-flex sm:px-3 dark:focus-visible:outline-[#FFC233] ${
              isAboutOpen
                ? 'border-[#2B2A6F]/40 bg-white text-[#2B2A6F] dark:border-[#FFC233] dark:bg-white/10 dark:text-white'
                : 'border-[#D4D3EC] bg-white/70 text-[#4C4B76] hover:bg-white hover:text-[#2B2A6F] dark:border-[#343269] dark:bg-transparent dark:text-[#C8C7E8] dark:hover:bg-white/10 dark:hover:text-white'
            }`}
          >
            <Info className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">About</span>
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={isExporting}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#FFC233] px-3.5 text-xs font-bold text-[#14132E] transition-colors hover:bg-[#FFD05C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:text-sm dark:focus-visible:outline-[#FFC233]"
          >
            {isExporting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
            <span>{isExporting ? 'Preparing...' : 'Download'}</span>
          </button>
        </div>
      </div>

      {/* Mobile sub-bar: filename + page count + About trigger */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E2E1F4] px-3 py-1 text-xs text-[#4C4B76] md:hidden dark:border-[#24224F] dark:text-[#C8C7E8]">
        <span className="min-w-0 flex-1 truncate font-medium" title={fileName}>
          {fileName}
        </span>
        <span className="shrink-0 font-semibold">
          Page {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => setIsAboutOpen((open) => !open)}
          aria-label="About KagazPDF"
          aria-expanded={isAboutOpen}
          aria-controls={aboutPanelId}
          title="About"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#4C4B76] transition-colors hover:bg-[#2B2A6F]/10 hover:text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:hidden dark:text-[#C8C7E8] dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:outline-[#FFC233]"
        >
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>About</span>
        </button>
      </div>

      {/* About panel */}
      {isAboutOpen && (
        <div
          id={aboutPanelId}
          role="dialog"
          aria-label="About KagazPDF"
          className="absolute top-full right-3 left-3 mt-2 rounded-2xl border border-[#DCDCF0] bg-white p-4 text-xs text-[#14132E] shadow-[0_14px_34px_rgba(20,19,46,0.18)] sm:right-6 sm:left-auto sm:w-80 dark:border-[#343269] dark:bg-[#19173A] dark:text-[#F4F4FC] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-extrabold text-[#2B2A6F] dark:text-white">
                KagazPDF
              </p>
              <p className="mt-0.5 text-[#4C4B76] dark:text-[#C8C7E8]">
                Free and open source (AGPL-3.0)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAboutOpen(false)}
              aria-label="Close about panel"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#4C4B76] transition-colors hover:bg-[#F4F4FC] hover:text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-8 sm:min-w-8 dark:text-[#C8C7E8] dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:outline-[#FFC233]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-1 border-t border-[#E2E1F4] pt-2.5 dark:border-[#2B2958]">
            <a
              href="https://github.com/princesingh281102-oss/pdf-editor"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-between rounded-lg px-2 py-1.5 font-semibold text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:text-[#FFC233] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
            >
              <span>Source code</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>

            <a
              href={`${import.meta.env.BASE_URL}THIRD-PARTY-LICENSES`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-between rounded-lg px-2 py-1.5 font-semibold text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:text-[#E2E1F7] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
            >
              <span>THIRD-PARTY-LICENSES</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
