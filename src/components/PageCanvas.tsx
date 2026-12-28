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
import {
  formatPdfRenderError,
  renderPdfPage,
  type ActiveRenderHandle,
} from '../pdf/renderer';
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
  onReplacePdfLine: (line: DetectedPdfLine, newText: string) => void;
  onDeletePdfLine: (line: DetectedPdfLine) => void;
  onCancelPdfLine: () => void;
}

function sampleLineBackgroundColor(
  canvas: HTMLCanvasElement,
  line: DetectedPdfLine
): string {
  if (canvas.width <= 0 || canvas.height <= 0) return '#ffffff';
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';

  const w = canvas.width;
  const h = canvas.height;
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(line.x * w)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(line.y * h)));
  const x1 = Math.max(0, Math.min(w - 1, Math.ceil((line.x + line.width) * w)));
  const y1 = Math.max(0, Math.min(h - 1, Math.ceil((line.y + line.height) * h)));

  const pad = Math.max(2, Math.round(canvas.width / 300));
  const points: Array<[number, number]> = [
    [x0, Math.max(0, y0 - pad)],
    [Math.floor((x0 + x1) / 2), Math.max(0, y0 - pad)],
    [x1, Math.max(0, y0 - pad)],
    [x0, Math.min(h - 1, y1 + pad)],
    [Math.floor((x0 + x1) / 2), Math.min(h - 1, y1 + pad)],
    [x1, Math.min(h - 1, y1 + pad)],
    [Math.max(0, x0 - pad), Math.floor((y0 + y1) / 2)],
    [Math.min(w - 1, x1 + pad), Math.floor((y0 + y1) / 2)],
  ];

  // Mode of sampled border pixels (exact solid page/cell background, ignoring hairline borders)
  const counts = new Map<string, number>();
  for (const [px, py] of points) {
    try {
      const data = ctx.getImageData(px, py, 1, 1).data;
      if (data[3] < 20) continue;
      const hex = `#${data[0].toString(16).padStart(2, '0')}${data[1]
        .toString(16)
        .padStart(2, '0')}${data[2].toString(16).padStart(2, '0')}`;
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    } catch {
      return '#ffffff';
    }
  }

  let bestHex = '#ffffff';
  let bestCount = 0;
  for (const [hex, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestHex = hex;
    }
  }
  return bestHex;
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
  onReplacePdfLine,
  onDeletePdfLine,
  onCancelPdfLine,
}: PageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderVersion, setRenderVersion] = useState(0);

  const displayWidth = Math.max(1, Math.floor(page.widthPt * scale));
  const displayHeight = Math.max(1, Math.floor(page.heightPt * scale));

  const pageAnnotations = useMemo(
    () => allAnnotations.filter((a) => a.pageNumber === page.pageNumber),
    [allAnnotations, page.pageNumber]
  );

  const pagePdfTextEdits = useMemo(
    () => pdfTextEdits.filter((e) => e.pageNumber === page.pageNumber),
    [pdfTextEdits, page.pageNumber]
  );

  const editBgColors = useMemo(() => {
    const map: Record<string, string> = {};
    const canvas = canvasRef.current;
    if (!canvas) return map;
    for (const edit of pagePdfTextEdits) {
      map[edit.lineId] = sampleLineBackgroundColor(canvas, edit.originalLine);
    }
    if (selectedPdfLineId && !map[selectedPdfLineId]) {
      const selected = detectedLines.find((l) => l.id === selectedPdfLineId);
      if (selected) {
        map[selected.id] = sampleLineBackgroundColor(canvas, selected);
      }
    }
    return map;
    // renderVersion triggers re-sampling once PDF.js finishes drawing onto canvas
  }, [pagePdfTextEdits, selectedPdfLineId, detectedLines, renderVersion]);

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

    handle.promise
      .then(() => {
        if (cancelled) return;
        setRenderVersion((v) => v + 1);
      })
      .catch((err) => {
        if (cancelled) return;
        setRenderError(formatPdfRenderError(err, page.pageNumber));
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
      className="relative mx-auto shrink-0 rounded-md bg-white shadow-[0_10px_28px_rgba(20,19,46,0.12)] ring-1 ring-[#2B2A6F]/10 dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] dark:ring-0"
      style={{ width: `${displayWidth}px`, height: `${displayHeight}px` }}
    >
      <canvas
        ref={canvasRef}
        className="block rounded-md"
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
        pdfTextEdits={pagePdfTextEdits}
        editBgColors={editBgColors}
        selectedPdfLineId={selectedPdfLineId}
        onSelectPdfLine={onSelectPdfLine}
        onReplacePdfLine={onReplacePdfLine}
        onDeletePdfLine={onDeletePdfLine}
        onCancelPdfLine={onCancelPdfLine}
      />
      {renderError && (
        <div
          role="alert"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-red-50/95 p-5 text-center text-xs leading-relaxed font-medium text-[#7A271A]"
        >
          <span>{renderError}</span>
        </div>
      )}
    </div>
  );
}
