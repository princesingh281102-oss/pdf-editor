import type { PDFDocumentProxy } from 'pdfjs-dist';

export type PdfErrorCode =
  | 'NOT_A_PDF'
  | 'PASSWORD_PROTECTED'
  | 'CORRUPT_PDF'
  | 'EMPTY_PDF'
  | 'LOAD_FAILED'
  | 'EXPORT_FAILED'
  | 'UNSUPPORTED_CHARACTERS';

export class PdfAppError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = 'PdfAppError';
    this.code = code;
  }
}

export interface PdfWarning {
  type: 'LARGE_FILE';
  message: string;
}

export interface PageMeta {
  id: string;
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: 0 | 90 | 180 | 270;
}

export type ZoomMode = 'fit-width' | 'fit-page' | 'custom';

export interface LoadedPdfDocument {
  fileName: string;
  fileSizeBytes: number;
  originalBytes: Uint8Array;
  pdfjsDoc: PDFDocumentProxy;
  pages: PageMeta[];
  hasEdits: boolean;
  dispose: () => Promise<void>;
}
