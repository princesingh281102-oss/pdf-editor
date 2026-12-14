import { useRef, type ChangeEvent } from 'react';
import { FilePlus2, Loader2, PanelLeft } from 'lucide-react';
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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenNewFile(file);
    }
    e.target.value = '';
  };

  return (
    <header className="shrink-0 border-b border-[#E2E1F4] bg-[#F4F4FC] transition-colors dark:border-[#24224F] dark:bg-[#14132E]">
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

        {/* Right: Open + Theme Toggle + Primary Download CTA */}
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
            onClick={onDownload}
            disabled={isExporting}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#FFC233] px-3.5 text-xs font-bold text-[#14132E] transition-colors hover:bg-[#FFD05C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:text-sm dark:focus-visible:outline-[#FFC233]"
          >
            {isExporting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
            <span>{isExporting ? 'Preparing...' : 'Download'}</span>
          </button>
        </div>
      </div>

      {/* Mobile sub-bar: filename + page count */}
      <div className="flex items-center justify-between gap-3 border-t border-[#E2E1F4] px-3 py-1.5 text-xs text-[#4C4B76] md:hidden dark:border-[#24224F] dark:text-[#C8C7E8]">
        <span className="min-w-0 flex-1 truncate font-medium" title={fileName}>
          {fileName}
        </span>
        <span className="shrink-0 font-semibold">
          Page {currentPage} / {totalPages}
        </span>
      </div>
    </header>
  );
}
