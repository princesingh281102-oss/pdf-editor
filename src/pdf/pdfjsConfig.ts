import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

let configured = false;

export function ensurePdfjsConfigured(): void {
  if (configured) return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  configured = true;
}

export { pdfjsLib, pdfWorkerUrl };
