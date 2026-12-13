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

const THUMBNAIL_WIDTH_PX = 128;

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
      aria-current={isActive ? 'page' : undefined}
      className={`group flex w-full flex-col items-center gap-1.5 rounded-xl p-2 text-center transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
        isActive ? 'bg-blue-50' : 'hover:bg-slate-100'
      }`}
    >
      <div
        className={`relative overflow-hidden rounded-md bg-white shadow-sm ring-2 transition ${
          isActive
            ? 'ring-blue-600'
            : 'ring-slate-200 group-hover:ring-slate-300'
        }`}
        style={{ width: `${THUMBNAIL_WIDTH_PX}px`, height: `${thumbHeight}px` }}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-hidden="true"
        />
      </div>
      <span
        className={`text-xs font-medium ${
          isActive ? 'text-blue-700' : 'text-slate-600'
        }`}
      >
        {page.pageNumber}
      </span>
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
      className="flex-1 space-y-2 overflow-y-auto px-2.5 py-3"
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
        className="flex w-44 shrink-0 flex-col border-r border-slate-200 bg-slate-50/80 lg:w-48"
      >
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-200 px-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pages ({pages.length})
          </span>
        </div>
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
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-56 max-w-[80vw] flex-col bg-white shadow-xl">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 px-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Pages ({pages.length})
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close thumbnails"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {listContent}
      </aside>
    </div>
  );
}
