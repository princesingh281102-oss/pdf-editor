import { PDFDocument } from 'pdf-lib';
import { LoadedPdfDocument, PdfAppError } from '../types/pdf';

/**
 * Exports the PDF bytes for download.
 * When no edits have been made, returns the exact original file bytes untouched.
 */
export async function exportPdfBytes(doc: LoadedPdfDocument): Promise<Uint8Array> {
  if (!doc.hasEdits) {
    return doc.originalBytes;
  }

  try {
    const pdfDoc = await PDFDocument.load(doc.originalBytes);
    return await pdfDoc.save();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown export error';
    throw new PdfAppError('EXPORT_FAILED', `Could not export PDF: ${message}`);
  }
}
