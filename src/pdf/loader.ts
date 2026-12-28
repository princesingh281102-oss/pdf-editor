import { ensurePdfjsConfigured, pdfjsLib } from './pdfjsConfig';
import { LoadedPdfDocument, PageMeta, PdfAppError, PdfWarning } from '../types/pdf';
import { readBlobAsArrayBuffer } from '../utils/browserCompat';
import { formatFileSize, hasPdfHeader } from '../utils/fileHelpers';

const LARGE_FILE_BYTES = 50 * 1024 * 1024;
const VERY_LARGE_FILE_BYTES = 150 * 1024 * 1024;

export interface LoadPdfResult {
  document: LoadedPdfDocument;
  warnings: PdfWarning[];
}

function normalizeRotation(rot: number): 0 | 90 | 180 | 270 {
  const normalized = ((rot % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export function classifyPdfjsError(err: unknown): PdfAppError {
  if (err instanceof PdfAppError) return err;

  const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
  const message =
    typeof err === 'object' && err !== null && 'message' in err ? String((err as { message: unknown }).message) : '';
  const combined = `${name} ${message}`;

  if (name === 'PasswordException' || /password/i.test(message)) {
    return new PdfAppError(
      'PASSWORD_PROTECTED',
      'This PDF is password-protected. Please remove the password first and open an unlocked copy.'
    );
  }

  if (name === 'InvalidPDFException' || name === 'MissingPDFException' || /invalid pdf|corrupt|damaged/i.test(message)) {
    return new PdfAppError(
      'CORRUPT_PDF',
      'This PDF appears to be damaged or invalid and could not be opened.'
    );
  }

  if (/is not a function|getOrInsert|undefined is not an object|cannot read propert|syntaxerror|unexpected token|webassembly|bigint/i.test(combined)) {
    return new PdfAppError(
      'LOAD_FAILED',
      'This browser is missing a feature needed to open the PDF. Try updating your browser or using a recent Chrome, Safari, or Firefox version.'
    );
  }

  if (/memory|allocation|oom|rangeerror|quota/i.test(combined)) {
    return new PdfAppError(
      'LOAD_FAILED',
      'Not enough browser memory to open this PDF. Try closing other tabs or opening a smaller file.'
    );
  }

  return new PdfAppError(
    'LOAD_FAILED',
    'Could not open this PDF file. Please verify it is a valid PDF or try another browser.'
  );
}

export async function loadPdfFile(file: File): Promise<LoadPdfResult> {
  if (file.size === 0) {
    throw new PdfAppError('EMPTY_PDF', 'This file is empty (0 bytes) and cannot be opened.');
  }

  const warnings: PdfWarning[] = [];
  if (file.size >= VERY_LARGE_FILE_BYTES) {
    warnings.push({
      type: 'LARGE_FILE',
      message: `Very large PDF (${formatFileSize(file.size)}). Everything runs locally in your browser, so rendering or downloading may take extra time and memory.`,
    });
  } else if (file.size >= LARGE_FILE_BYTES) {
    warnings.push({
      type: 'LARGE_FILE',
      message: `Large PDF (${formatFileSize(file.size)}). Page rendering runs locally in your browser and may take a moment.`,
    });
  }

  const arrayBuffer = await readBlobAsArrayBuffer(file);
  const originalBytes = new Uint8Array(arrayBuffer);

  const looksLikePdfExt = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!hasPdfHeader(originalBytes)) {
    if (!looksLikePdfExt) {
      throw new PdfAppError('NOT_A_PDF', `"${file.name}" is not a PDF file. Please select a .pdf document.`);
    }
    throw new PdfAppError(
      'CORRUPT_PDF',
      `"${file.name}" does not have a valid PDF header and appears to be damaged or in another format.`
    );
  }

  ensurePdfjsConfigured();

  // Pass a copy (.slice()) because PDF.js may transfer the buffer to its worker.
  // Keeping originalBytes untouched guarantees unedited downloads return exact original bytes.
  const standardFontDataUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}standard_fonts/`
      : undefined;

  const loadingTask = pdfjsLib.getDocument({
    data: originalBytes.slice(),
    useSystemFonts: false,
    useWasm: false,
    standardFontDataUrl,
  });

  let pdfjsDoc;
  try {
    pdfjsDoc = await loadingTask.promise;
  } catch (err) {
    throw classifyPdfjsError(err);
  }

  if (!pdfjsDoc || pdfjsDoc.numPages < 1) {
    await loadingTask.destroy();
    throw new PdfAppError('EMPTY_PDF', 'This PDF contains no pages.');
  }

  try {
    const pages: PageMeta[] = [];
    for (let i = 1; i <= pdfjsDoc.numPages; i++) {
      const page = await pdfjsDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      pages.push({
        id: `page-${i}`,
        pageNumber: i,
        widthPt: viewport.width,
        heightPt: viewport.height,
        rotation: normalizeRotation(page.rotate),
      });
    }

    return {
      document: {
        fileName: file.name,
        fileSizeBytes: file.size,
        originalBytes,
        pdfjsDoc,
        pages,
        hasEdits: false,
        dispose: () => loadingTask.destroy(),
      },
      warnings,
    };
  } catch (err) {
    await loadingTask.destroy();
    throw classifyPdfjsError(err);
  }
}
