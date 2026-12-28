import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface RenderPageOptions {
  pdfjsDoc: PDFDocumentProxy;
  pageNumber: number;
  canvas: HTMLCanvasElement;
  scale: number;
  maxPixelRatio?: number;
}

export interface ActiveRenderHandle {
  promise: Promise<void>;
  cancel: () => void;
}

/**
 * Translates low-level PDF.js / browser runtime rendering exceptions into clear
 * user-facing guidance without exposing raw internal error syntax.
 */
export function formatPdfRenderError(err: unknown, pageNumber: number): string {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : '';

  if (
    /is not a function|getOrInsert|undefined is not an object|cannot read propert|unexpected token|syntaxerror|webassembly|bigint|offscreencanvas/i.test(
      `${name} ${message}`
    )
  ) {
    return `Page ${pageNumber} couldn't be displayed in this browser. Try updating your browser or opening the PDF in a recent Chrome, Safari, or Firefox version.`;
  }

  if (/memory|allocation|oom|rangeerror|quota/i.test(`${name} ${message}`)) {
    return `Not enough memory to display page ${pageNumber} at this zoom level. Try zooming out or closing other tabs.`;
  }

  if (
    name === 'InvalidPDFException' ||
    name === 'MissingPDFException' ||
    /invalid pdf|corrupt|damaged|format/i.test(message)
  ) {
    return `Page ${pageNumber} contains damaged or unsupported PDF data and could not be displayed.`;
  }

  return `Could not display page ${pageNumber}. This page may use unsupported PDF features or require a newer browser.`;
}

export function renderPdfPage({
  pdfjsDoc,
  pageNumber,
  canvas,
  scale,
  maxPixelRatio = 2.5,
}: RenderPageOptions): ActiveRenderHandle {
  let cancelled = false;
  let renderTask: RenderTask | null = null;

  const promise = (async () => {
    const page = await pdfjsDoc.getPage(pageNumber);
    if (cancelled) return;

    const viewport = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, maxPixelRatio);

    const outputWidth = Math.max(1, Math.floor(viewport.width * dpr));
    const outputHeight = Math.max(1, Math.floor(viewport.height * dpr));

    if (canvas.width !== outputWidth) canvas.width = outputWidth;
    if (canvas.height !== outputHeight) canvas.height = outputHeight;

    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined;

    renderTask = page.render({
      canvas,
      viewport,
      transform,
    });

    try {
      await renderTask.promise;
    } catch (err) {
      const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
      if (name === 'RenderingCancelledException' || cancelled) {
        return;
      }
      throw err;
    }
  })();

  return {
    promise,
    cancel: () => {
      cancelled = true;
      renderTask?.cancel();
    },
  };
}
