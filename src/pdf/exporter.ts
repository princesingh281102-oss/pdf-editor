import {
  degrees,
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
  type PDFImage,
} from 'pdf-lib';
import type {
  PageAnnotation,
  PdfTextEdit,
  TextFontFamily,
} from '../types/annotations';
import { LoadedPdfDocument, PdfAppError } from '../types/pdf';
import { settleAll } from '../utils/browserCompat';
import {
  isWinAnsiText,
  preserveLeadingBullet,
  stripLeadingBullet,
  validateEditableText,
} from '../utils/latinValidation';
import { applyMuPdfRedactions } from './mupdfTextEngine';

export interface LineRemovalReport {
  editId: string;
  lineText: string;
  matchedOperators: number;
  location: 'page-stream' | 'not-found';
  note?: string;
}
import {
  getVisualPageSize,
  normalizePageRotation,
  parseHexColor,
  TEXT_BASELINE_OFFSET_FACTOR,
  TEXT_LINE_HEIGHT_FACTOR,
  visualPointToPdfPoint,
  visualRectToPdfDrawParams,
  wrapTextLines,
} from './coordinates';
import {
  ensureFontLoaded,
  getCachedFontCodePoints,
  getFallbackTrueTypeFamily,
  getFontMeta,
  resolveFontVariant,
} from './fonts';

function resolveStandardFont(
  family: TextFontFamily,
  bold: boolean,
  italic: boolean
): StandardFonts {
  if (family === 'Times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'Courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

export function hasEffectiveAnnotations(
  annotations: PageAnnotation[],
  pdfTextEdits: PdfTextEdit[] = []
): boolean {
  if (pdfTextEdits.length > 0) return true;
  return annotations.some(
    (ann) => ann.type === 'signature' || (ann.type === 'text' && ann.text.length > 0)
  );
}

export interface ExportResult {
  bytes: Uint8Array;
  lineRemovalReports: LineRemovalReport[];
}

export async function exportPdfWithReport(
  doc: LoadedPdfDocument,
  annotations: PageAnnotation[] = [],
  pdfTextEdits: PdfTextEdit[] = []
): Promise<ExportResult> {
  if (!doc.hasEdits && !hasEffectiveAnnotations(annotations, pdfTextEdits)) {
    return { bytes: doc.originalBytes, lineRemovalReports: [] };
  }

  const normalizedTextEdits: PdfTextEdit[] = pdfTextEdits.map((edit) =>
    edit.action === 'replace'
      ? {
          ...edit,
          replacementText: preserveLeadingBullet(edit.originalLine, edit.replacementText),
        }
      : edit
  );

  for (const ann of annotations) {
    if (ann.type === 'text' && ann.text.length > 0) {
      if (!isWinAnsiText(ann.text)) {
        const meta = getFontMeta(ann.fontFamily);
        const ttfFamily =
          meta.kind === 'standard' ? getFallbackTrueTypeFamily(ann.fontFamily) : ann.fontFamily;
        await ensureFontLoaded(ttfFamily, ann.bold, ann.italic).catch(() => {});
      }
      const validation = validateEditableText(ann.text, {
        fontFamily: ann.fontFamily,
        bold: ann.bold,
        italic: ann.italic,
      });
      if (!validation.valid) {
        throw new PdfAppError(
          'UNSUPPORTED_CHARACTERS',
          validation.message ?? 'Unsupported characters in text annotation.'
        );
      }
    }
  }

  for (const edit of normalizedTextEdits) {
    if (edit.action === 'replace' && edit.replacementText.length > 0) {
      const line = edit.originalLine;
      const { bulletChar, bodyText } = stripLeadingBullet(edit.replacementText);
      const keepLeadingBullet = Boolean(line.leadingBullet && bulletChar === line.leadingBullet.char);
      const textToValidate = keepLeadingBullet ? bodyText : edit.replacementText;

      if (!isWinAnsiText(textToValidate)) {
        const ttfFamily = getFallbackTrueTypeFamily(line.fontFamily);
        await settleAll([
          ensureFontLoaded(ttfFamily, line.bold, line.italic),
          ensureFontLoaded(
            ttfFamily === 'Merriweather' ? 'Roboto' : 'Merriweather',
            line.bold,
            line.italic
          ),
        ]);
      }

      const validation = validateEditableText(textToValidate, {
        fontFamily: line.fontFamily,
        bold: line.bold,
        italic: line.italic,
        pdfSupportedChars: line.pdfSupportedChars,
      });
      if (!validation.valid) {
        throw new PdfAppError(
          'UNSUPPORTED_CHARACTERS',
          validation.message ?? 'Unsupported characters in replacement text.'
        );
      }
    }
  }

  try {
    const lineRemovalReports: LineRemovalReport[] = [];
    let baseBytes = doc.originalBytes;

    // 1a. Remove existing PDF text permanently via MuPDF redactions (no opaque boxes)
    if (normalizedTextEdits.length > 0) {
      const { redactedBytes, reports } = await applyMuPdfRedactions(
        doc.originalBytes,
        normalizedTextEdits
      );
      baseBytes = redactedBytes;
      for (let i = 0; i < reports.length; i++) {
        const rep = reports[i];
        lineRemovalReports.push({
          editId: normalizedTextEdits[i]?.id ?? rep.lineId,
          lineText: rep.text,
          matchedOperators: rep.quadCount,
          location: rep.removed ? 'page-stream' : 'not-found',
        });
      }
    }

    const pdfDoc = await PDFDocument.load(baseBytes);
    let fontkitRegistered = false;
    const fontCache = new Map<string, PDFFont>();
    const imageCache = new Map<string, PDFImage>();

    const getFont = async (family: TextFontFamily, bold: boolean, italic: boolean) => {
      const meta = getFontMeta(family);
      const variant = resolveFontVariant(family, bold, italic);
      const cacheKey = `${family}:${variant}`;
      const cached = fontCache.get(cacheKey);
      if (cached) return cached;

      if (meta.kind === 'standard') {
        const stdKey = resolveStandardFont(family, bold, italic);
        const embedded = await pdfDoc.embedFont(stdKey);
        fontCache.set(cacheKey, embedded);
        return embedded;
      }

      if (!fontkitRegistered) {
        const { default: fontkit } = await import('@pdf-lib/fontkit');
        pdfDoc.registerFontkit(fontkit);
        fontkitRegistered = true;
      }

      const fontBytes = await ensureFontLoaded(family, bold, italic);
      if (!fontBytes) {
        throw new Error(`Could not load font bytes for ${family}.`);
      }

      // Disable subsetting and OpenType substitution features (calt/liga) so
      // @pdf-lib/fontkit preserves all glyphs and clean ToUnicode mappings.
      const embedded = await pdfDoc.embedFont(fontBytes, {
        subset: false,
        features: { calt: false, liga: false },
      });
      fontCache.set(cacheKey, embedded);
      return embedded;
    };

    const getFontForText = async (
      family: TextFontFamily,
      bold: boolean,
      italic: boolean,
      text: string
    ) => {
      const meta = getFontMeta(family);
      if (meta.kind === 'standard' && isWinAnsiText(text)) {
        return getFont(family, bold, italic);
      }

      const primary = meta.kind === 'standard' ? getFallbackTrueTypeFamily(family) : family;
      const alt: TextFontFamily = primary === 'Merriweather' ? 'Roboto' : 'Merriweather';

      const supportsAll = async (cand: TextFontFamily): Promise<boolean> => {
        await ensureFontLoaded(cand, bold, italic).catch(() => {});
        const set = getCachedFontCodePoints(cand, bold, italic);
        if (!set) return false;
        for (const ch of text) {
          const code = ch.codePointAt(0);
          if (code !== undefined && code !== 0x0a && code !== 0x0d && code !== 0x09 && !set.has(code)) {
            return false;
          }
        }
        return true;
      };

      if (await supportsAll(primary)) {
        return getFont(primary, bold, italic);
      }
      if (await supportsAll(alt)) {
        return getFont(alt, bold, italic);
      }
      return getFont(primary, bold, italic);
    };

    const getImage = async (
      key: string,
      bytes: Uint8Array,
      mimeType: 'image/png' | 'image/jpeg'
    ) => {
      const cached = imageCache.get(key);
      if (cached) return cached;
      const embedded =
        mimeType === 'image/jpeg'
          ? await pdfDoc.embedJpg(bytes)
          : await pdfDoc.embedPng(bytes);
      imageCache.set(key, embedded);
      return embedded;
    };

    const pages = pdfDoc.getPages();

    // 1b. Draw replacement text for edited lines on the redacted pages
    if (normalizedTextEdits.length > 0) {
      const editsByPage = new Map<number, PdfTextEdit[]>();
      for (const edit of normalizedTextEdits) {
        const list = editsByPage.get(edit.pageNumber) ?? [];
        list.push(edit);
        editsByPage.set(edit.pageNumber, list);
      }

      for (const [pageNumber, pageEdits] of editsByPage) {
        const pageIndex = pageNumber - 1;
        const pdfPage = pages[pageIndex];
        if (!pdfPage) continue;
        const cropBox = pdfPage.getCropBox();
        const rotation = normalizePageRotation(pdfPage.getRotation().angle);

        for (const edit of pageEdits) {
          if (edit.action !== 'replace' || edit.replacementText.length === 0) {
            continue;
          }
          const line = edit.originalLine;
          const { bulletChar, bodyText } = stripLeadingBullet(edit.replacementText);
          const keepLeadingBullet = Boolean(
            line.leadingBullet && bulletChar === line.leadingBullet.char
          );
          const drawText = keepLeadingBullet ? bodyText : edit.replacementText;
          if (drawText.length === 0) continue;

          const drawVx = keepLeadingBullet ? line.leadingBullet!.bodyBaselineVx : line.baselineVx;
          const drawVy = keepLeadingBullet ? line.leadingBullet!.bodyBaselineVy : line.baselineVy;

          const font = await getFontForText(line.fontFamily, line.bold, line.italic, drawText);
          const { r, g, b } = parseHexColor(line.color);
          const anchor = visualPointToPdfPoint(cropBox, rotation, drawVx, drawVy);

          pdfPage.drawText(drawText, {
            x: anchor.x,
            y: anchor.y,
            size: line.fontSizePt,
            font,
            color: rgb(r, g, b),
            rotate: degrees(rotation + (line.angleDeg ?? 0)),
          });
        }
      }
    }

    // 2. Apply user-added annotations
    for (const ann of annotations) {
      const pdfPage = pages[ann.pageNumber - 1];
      if (!pdfPage) continue;

      const cropBox = pdfPage.getCropBox();
      const rotation = normalizePageRotation(pdfPage.getRotation().angle);
      const visSize = getVisualPageSize(cropBox, rotation);

      if (ann.type === 'text') {
        if (ann.text.length === 0) continue;

        const font = await getFontForText(ann.fontFamily, ann.bold, ann.italic, ann.text);
        const vx = ann.x * visSize.width;
        const vy = ann.y * visSize.height;
        const boxWidthPt = Math.max(20, ann.width * visSize.width);

        const lines = wrapTextLines(ann.text, boxWidthPt, (seg) =>
          font.widthOfTextAtSize(seg, ann.fontSizePt)
        );

        const lineHeightPt = ann.fontSizePt * TEXT_LINE_HEIGHT_FACTOR;
        const baselineOffsetPt = ann.fontSizePt * TEXT_BASELINE_OFFSET_FACTOR;
        const { r, g, b } = parseHexColor(ann.color);

        for (let i = 0; i < lines.length; i++) {
          const lineText = lines[i];
          if (lineText.length === 0) continue;

          const vyBaseline = vy + baselineOffsetPt + i * lineHeightPt;
          const anchor = visualPointToPdfPoint(cropBox, rotation, vx, vyBaseline);

          pdfPage.drawText(lineText, {
            x: anchor.x,
            y: anchor.y,
            size: ann.fontSizePt,
            font,
            color: rgb(r, g, b),
            rotate: degrees(rotation),
          });
        }
      } else if (ann.type === 'signature') {
        const embedded = await getImage(ann.imageDataUrl, ann.imageBytes, ann.mimeType);
        const vx = ann.x * visSize.width;
        const vy = ann.y * visSize.height;
        const vw = ann.width * visSize.width;
        const vh = ann.height * visSize.height;

        const drawParams = visualRectToPdfDrawParams(cropBox, rotation, vx, vy, vw, vh);
        pdfPage.drawImage(embedded, {
          x: drawParams.x,
          y: drawParams.y,
          width: drawParams.width,
          height: drawParams.height,
          rotate: degrees(drawParams.rotateDegrees),
        });
      }
    }

    const bytes = await pdfDoc.save();
    return { bytes, lineRemovalReports };
  } catch (err) {
    if (err instanceof PdfAppError) throw err;
    const message = err instanceof Error ? err.message : 'Unknown export error';
    throw new PdfAppError('EXPORT_FAILED', `Could not export PDF: ${message}`);
  }
}

/**
 * Exports the PDF bytes for download.
 * When no edits have been made, returns the exact original file bytes untouched.
 */
export async function exportPdfBytes(
  doc: LoadedPdfDocument,
  annotations: PageAnnotation[] = [],
  pdfTextEdits: PdfTextEdit[] = []
): Promise<Uint8Array> {
  const res = await exportPdfWithReport(doc, annotations, pdfTextEdits);
  return res.bytes;
}
