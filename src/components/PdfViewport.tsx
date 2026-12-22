import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type {
  DetectedPdfLine,
  EditorTool,
  PageAnnotation,
  PdfTextEdit,
  SignatureAsset,
  TextStyleConfig,
} from '../types/annotations';
import type { PageMeta, ZoomMode } from '../types/pdf';
import { PageCanvas } from './PageCanvas';

interface PdfViewportProps {
  pdfjsDoc: PDFDocumentProxy;
  pages: PageMeta[];
  zoomMode: ZoomMode;
  customScale: number;
  currentPage: number;
  scrollToPageRequest: { pageNumber: number; seq: number } | null;
  onActivePageChange: (pageNumber: number) => void;
  onEffectiveScaleChange: (scale: number) => void;
  annotations: PageAnnotation[];
  activeTool: EditorTool;
  selectedId: string | null;
  editingTextId: string | null;
  textDefaults: TextStyleConfig;
  pendingSignature: SignatureAsset | null;
  onSelectAnnotation: (id: string | null) => void;
  onStartEditingText: (id: string | null) => void;
  onAddAnnotation: (ann: PageAnnotation, nextTool?: EditorTool) => void;
  onSetTool: (tool: EditorTool) => void;
  onPreviewAnnotations: (next: PageAnnotation[]) => void;
  onCommitSnapshot: (before: PageAnnotation[], after: PageAnnotation[]) => void;
  onDeleteAnnotation: (id: string) => void;
  detectedLinesByPage: Record<number, DetectedPdfLine[]>;
  pdfTextEdits: PdfTextEdit[];
  selectedPdfLineId: string | null;
  onSelectPdfLine: (line: DetectedPdfLine | null) => void;
  onReplacePdfLine: (line: DetectedPdfLine, newText: string) => void;
  onDeletePdfLine: (line: DetectedPdfLine) => void;
  onCancelPdfLine: () => void;
}

function clampScale(value: number): number {
  return Math.min(3, Math.max(0.25, value));
}

export function PdfViewport({
  pdfjsDoc,
  pages,
  zoomMode,
  customScale,
  currentPage,
  scrollToPageRequest,
  onActivePageChange,
  onEffectiveScaleChange,
  annotations,
  activeTool,
  selectedId,
  editingTextId,
  textDefaults,
  pendingSignature,
  onSelectAnnotation,
  onStartEditingText,
  onAddAnnotation,
  onSetTool,
  onPreviewAnnotations,
  onCommitSnapshot,
  onDeleteAnnotation,
  detectedLinesByPage,
  pdfTextEdits,
  selectedPdfLineId,
  onSelectPdfLine,
  onReplacePdfLine,
  onDeletePdfLine,
  onCancelPdfLine,
}: PdfViewportProps) {
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 600,
  });
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());

  const registerElement = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageElementsRef.current.set(pageNumber, el);
    } else {
      pageElementsRef.current.delete(pageNumber);
    }
  }, []);

  useEffect(() => {
    if (!scrollRoot) return;

    const updateSize = () => {
      const style = window.getComputedStyle(scrollRoot);
      const padX =
        (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const padY =
        (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      setContainerSize({
        width: Math.max(160, scrollRoot.clientWidth - padX - 8),
        height: Math.max(160, scrollRoot.clientHeight - padY - 8),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(scrollRoot);
    return () => observer.disconnect();
  }, [scrollRoot]);

  const getScaleForPage = useCallback(
    (page: PageMeta): number => {
      if (zoomMode === 'custom') {
        return clampScale(customScale);
      }
      const widthScale = containerSize.width / Math.max(page.widthPt, 1);

      if (zoomMode === 'fit-width') {
        return clampScale(widthScale);
      }

      const heightScale = containerSize.height / Math.max(page.heightPt, 1);
      return clampScale(Math.min(widthScale, heightScale));
    },
    [zoomMode, customScale, containerSize.width, containerSize.height]
  );

  const activePageMeta = useMemo(
    () => pages.find((p) => p.pageNumber === currentPage) ?? pages[0],
    [pages, currentPage]
  );

  const activeEffectiveScale = activePageMeta ? getScaleForPage(activePageMeta) : 1;

  useEffect(() => {
    onEffectiveScaleChange(activeEffectiveScale);
  }, [activeEffectiveScale, onEffectiveScaleChange]);

  // Scroll to requested page from thumbnail sidebar
  useEffect(() => {
    if (!scrollToPageRequest) return;
    const el = pageElementsRef.current.get(scrollToPageRequest.pageNumber);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [scrollToPageRequest]);

  // Track which page is nearest the vertical center of the viewport
  useEffect(() => {
    if (!scrollRoot) return;

    let rafId = 0;
    const updateActivePage = () => {
      rafId = 0;
      const rootRect = scrollRoot.getBoundingClientRect();
      const viewportMidY = rootRect.top + rootRect.height / 2;

      let bestPage = pages[0]?.pageNumber ?? 1;
      let bestDistance = Number.POSITIVE_INFINITY;

      for (const page of pages) {
        const el = pageElementsRef.current.get(page.pageNumber);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const pageMidY = rect.top + rect.height / 2;
        const distance = Math.abs(pageMidY - viewportMidY);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestPage = page.pageNumber;
        }
      }

      onActivePageChange(bestPage);
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActivePage);
    };

    scrollRoot.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scrollRoot.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scrollRoot, pages, onActivePageChange]);

  return (
    <main
      ref={setScrollRoot}
      className={`relative z-10 h-full w-full flex-1 bg-transparent px-3 pt-3 pb-16 transition-colors sm:py-6 sm:pr-8 sm:pl-20 sm:pb-20 ${
        zoomMode === 'custom' ? 'overflow-auto' : 'overflow-x-hidden overflow-y-auto'
      }`}
      aria-label="PDF document pages"
    >
      <div
        className={`flex flex-col items-center gap-4 sm:gap-6 ${
          zoomMode === 'custom' ? 'min-w-fit' : 'w-full min-w-0'
        }`}
      >
        {pages.map((page) => (
          <PageCanvas
            key={page.id}
            pdfjsDoc={pdfjsDoc}
            page={page}
            scale={getScaleForPage(page)}
            scrollRoot={scrollRoot}
            registerElement={registerElement}
            allAnnotations={annotations}
            activeTool={activeTool}
            selectedId={selectedId}
            editingTextId={editingTextId}
            textDefaults={textDefaults}
            pendingSignature={pendingSignature}
            onSelectAnnotation={onSelectAnnotation}
            onStartEditingText={onStartEditingText}
            onAddAnnotation={onAddAnnotation}
            onSetTool={onSetTool}
            onPreviewAnnotations={onPreviewAnnotations}
            onCommitSnapshot={onCommitSnapshot}
            onDeleteAnnotation={onDeleteAnnotation}
            detectedLines={detectedLinesByPage[page.pageNumber] ?? []}
            pdfTextEdits={pdfTextEdits}
            selectedPdfLineId={selectedPdfLineId}
            onSelectPdfLine={onSelectPdfLine}
            onReplacePdfLine={onReplacePdfLine}
            onDeletePdfLine={onDeletePdfLine}
            onCancelPdfLine={onCancelPdfLine}
          />
        ))}
      </div>
    </main>
  );
}
