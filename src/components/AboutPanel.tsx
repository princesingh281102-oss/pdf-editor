import { useEffect, type RefObject } from 'react';
import { ExternalLink, X } from 'lucide-react';

export function useAboutDismiss(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void
): void {
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, containerRef, onClose]);
}

interface AboutPanelProps {
  id: string;
  onClose: () => void;
  placement?: 'bottom' | 'top';
  className?: string;
}

export function AboutPanel({
  id,
  onClose,
  placement = 'bottom',
  className = '',
}: AboutPanelProps) {
  const positionClass =
    placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';

  return (
    <div
      id={id}
      role="dialog"
      aria-label="About KagazPDF"
      className={`absolute z-30 rounded-2xl border border-[#DCDCF0] bg-white p-4 text-left text-xs text-[#14132E] shadow-[0_14px_34px_rgba(20,19,46,0.18)] dark:border-[#343269] dark:bg-[#19173A] dark:text-[#F4F4FC] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] ${positionClass} ${className}`}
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
          onClick={onClose}
          aria-label="Close about panel"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#4C4B76] outline-none transition-colors hover:bg-[#F4F4FC] hover:text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-8 sm:min-w-8 dark:text-[#C8C7E8] dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:outline-[#FFC233]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-1 border-t border-[#E2E1F4] pt-2.5 dark:border-[#2B2958]">
        <a
          href="https://github.com/princesingh281102-oss/pdf-editor"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-between rounded-lg px-2 py-1.5 font-semibold text-[#2B2A6F] outline-none transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:text-[#FFC233] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
        >
          <span>Source code</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>

        <a
          href={`${import.meta.env.BASE_URL}THIRD-PARTY-LICENSES`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-between rounded-lg px-2 py-1.5 font-semibold text-[#2B2A6F] outline-none transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:text-[#E2E1F7] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
        >
          <span>Third-party licenses</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </div>
  );
}
