import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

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
