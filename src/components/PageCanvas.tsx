import { useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PageMeta } from '../types/pdf';
import type {
  DetectedPdfLine,
  EditorTool,
  PageAnnotation,
  PdfTextEdit,
  SignatureAsset,
  TextStyleConfig,
} from '../types/annotations';
import { renderPdfPage, type ActiveRenderHandle } from '../pdf/renderer';
import { AnnotationLayer } from './AnnotationLayer';

interface PageCanvasProps {
  pdfjsDoc: PDFDocumentProxy;
  page: PageMeta;
  scale: number;
  scrollRoot: HTMLElement | null;
  registerElement: (pageNumber: number, el: HTMLDivElement | null) => void;
  allAnnotations: PageAnnotation[];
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
  detectedLines: DetectedPdfLine[];
  pdfTextEdits: PdfTextEdit[];
  selectedPdfLineId: string | null;
  onSelectPdfLine: (line: DetectedPdfLine | null) => void;
}

export function PageCanvas({
  pdfjsDoc,
  page,
  scale,
  scrollRoot,
  registerElement,
  allAnnotations,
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
  detectedLines,
  pdfTextEdits,
  selectedPdfLineId,
  onSelectPdfLine,
}: PageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const displayWidth = Math.max(1, Math.floor(page.widthPt * scale));
  const displayHeight = Math.max(1, Math.floor(page.heightPt * scale));

  const pageAnnotations = useMemo(
    () => allAnnotations.filter((a) => a.pageNumber === page.pageNumber),
    [allAnnotations, page.pageNumber]
  );

  useEffect(() => {
    registerElement(page.pageNumber, containerRef.current);
    return () => registerElement(page.pageNumber, null);
  }, [page.pageNumber, registerElement]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      { root: scrollRoot, rootMargin: '600px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!isNearViewport) {
      // Release backing buffer for far-offscreen pages to keep memory bounded on large PDFs.
      canvas.width = 0;
      canvas.height = 0;
      return;
    }

    let cancelled = false;
    setRenderError(null);

    const handle: ActiveRenderHandle = renderPdfPage({
      pdfjsDoc,
      pageNumber: page.pageNumber,
      canvas,
      scale,
    });

    handle.promise.catch((err) => {
      if (cancelled) return;
      const msg = err instanceof Error ? err.message : 'Page render failed';
      setRenderError(msg);
    });

    return () => {
      cancelled = true;
      handle.cancel();
    };
  }, [isNearViewport, pdfjsDoc, page.pageNumber, scale]);

  return (
    <div
      ref={containerRef}
      data-page-number={page.pageNumber}
      className="relative mx-auto shrink-0 overflow-hidden rounded-md bg-white shadow-[0_10px_28px_rgba(20,19,46,0.12)] ring-1 ring-[#2B2A6F]/10 dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] dark:ring-0"
      style={{ width: `${displayWidth}px`, height: `${displayHeight}px` }}
    >
      <canvas
        ref={canvasRef}
        className="block"
        aria-label={`Page ${page.pageNumber}`}
      />
      <AnnotationLayer
        page={page}
        scale={scale}
        displayWidth={displayWidth}
        displayHeight={displayHeight}
        annotations={pageAnnotations}
        allAnnotations={allAnnotations}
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
        detectedLines={detectedLines}
        pdfTextEdits={pdfTextEdits}
        selectedPdfLineId={selectedPdfLineId}
        onSelectPdfLine={onSelectPdfLine}
      />
      {renderError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-red-50/90 p-4 text-center text-xs text-red-800">
          Failed to render page {page.pageNumber}: {renderError}
        </div>
      )}
    </div>
  );
}
