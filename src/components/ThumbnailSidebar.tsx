import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { X } from 'lucide-react';
import type { PageMeta } from '../types/pdf';
import { renderPdfPage, type ActiveRenderHandle } from '../pdf/renderer';

interface ThumbnailSidebarProps {
  pdfjsDoc: PDFDocumentProxy;
  pages: PageMeta[];
  currentPage: number;
  isOpen: boolean;
  isDesktop: boolean;
  onSelectPage: (pageNumber: number) => void;
  onCloseMobile: () => void;
}

interface ThumbnailCardProps {
  pdfjsDoc: PDFDocumentProxy;
  page: PageMeta;
  isActive: boolean;
  scrollRoot: HTMLDivElement | null;
  onClick: () => void;
}

const THUMBNAIL_WIDTH_PX = 96;

function ThumbnailCard({
  pdfjsDoc,
  page,
  isActive,
  scrollRoot,
  onClick,
}: ThumbnailCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  const scale = THUMBNAIL_WIDTH_PX / Math.max(page.widthPt, 1);
  const thumbHeight = Math.round(page.heightPt * scale);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !scrollRoot) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
          }
        }
      },
      { root: scrollRoot, rootMargin: '240px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    if (!isVisible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle: ActiveRenderHandle = renderPdfPage({
      pdfjsDoc,
      pageNumber: page.pageNumber,
      canvas,
      scale,
      maxPixelRatio: 1.5,
    });

    handle.promise.catch((err) => {
      console.error(`Failed to render thumbnail for page ${page.pageNumber}:`, err);
    });

    return () => {
      handle.cancel();
    };
  }, [isVisible, pdfjsDoc, page.pageNumber, scale]);

  useEffect(() => {
    if (isActive && cardRef.current) {
      cardRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isActive]);

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onClick}
      aria-label={`Go to page ${page.pageNumber}`}
      aria-current={isActive ? 'page' : undefined}
      className="group flex min-h-11 w-full flex-col items-center rounded-xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:focus-visible:outline-[#FFC233]"
    >
      <div
        className={`relative overflow-hidden rounded-lg bg-white p-1 pb-5 transition ${
          isActive
            ? 'ring-2 ring-[#FFC233] shadow-sm'
            : 'opacity-70 ring-1 ring-[#D4D3EC] group-hover:opacity-100 dark:opacity-65 dark:ring-transparent dark:group-hover:opacity-100'
        }`}
      >
        <div
          className="overflow-hidden rounded-[4px] bg-white"
          style={{ width: `${THUMBNAIL_WIDTH_PX}px`, height: `${thumbHeight}px` }}
        >
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            aria-hidden="true"
          />
        </div>
        <span className="absolute right-0 bottom-1 left-0 text-center text-[11px] font-semibold text-[#2B2A6F]">
          {page.pageNumber}
        </span>
      </div>
    </button>
  );
}

export function ThumbnailSidebar({
  pdfjsDoc,
  pages,
  currentPage,
  isOpen,
  isDesktop,
  onSelectPage,
  onCloseMobile,
}: ThumbnailSidebarProps) {
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);

  if (!isOpen) return null;

  const listContent = (
    <div
      ref={setScrollRoot}
      className="flex-1 space-y-3 overflow-y-auto px-3 py-4"
    >
      {pages.map((page) => (
        <ThumbnailCard
          key={page.id}
          pdfjsDoc={pdfjsDoc}
          page={page}
          isActive={page.pageNumber === currentPage}
          scrollRoot={scrollRoot}
          onClick={() => {
            onSelectPage(page.pageNumber);
            if (!isDesktop) {
              onCloseMobile();
            }
          }}
        />
      ))}
    </div>
  );

  if (isDesktop) {
    return (
      <aside
        aria-label="Page thumbnails"
        className="relative z-10 flex w-36 shrink-0 flex-col bg-[#F4F4FC]/65 backdrop-blur-[2px] transition-colors lg:w-40 dark:bg-[#0A091B]/45"
      >
        {listContent}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Page thumbnails"
    >
      <div
        className="fixed inset-0 bg-[#14132E]/55 backdrop-blur-[1px]"
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-52 max-w-[80vw] flex-col border-r border-[#E2E1F4] bg-[#F4F4FC] shadow-xl dark:border-[#24224F] dark:bg-[#14132E]">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E1F4] px-3 dark:border-[#24224F]">
          <span className="text-xs font-bold tracking-wide text-[#2B2A6F] uppercase dark:text-white">
            Pages ({pages.length})
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close thumbnails"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#2B2A6F] hover:bg-[#2B2A6F]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:text-white dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {listContent}
      </aside>
    </div>
  );
}
