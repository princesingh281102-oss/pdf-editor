import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { exportPdfBytes } from './exporter';
import type { LoadedPdfDocument } from '../types/pdf';

describe('exportPdfBytes', () => {
  it('returns the exact original bytes when no edits have been made', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([200, 300]);
    const originalBytes = await pdf.save();

    const doc: LoadedPdfDocument = {
      fileName: 'sample.pdf',
      fileSizeBytes: originalBytes.byteLength,
      originalBytes,
      pdfjsDoc: {} as PDFDocumentProxy,
      pages: [{ id: 'page-1', pageNumber: 1, widthPt: 200, heightPt: 300, rotation: 0 }],
      hasEdits: false,
      dispose: async () => {},
    };

    const exported = await exportPdfBytes(doc);
    expect(exported).toBe(originalBytes);
    expect(Array.from(exported)).toEqual(Array.from(originalBytes));
  });
});
