import {
  degrees,
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
  type PDFImage,
} from 'pdf-lib';
import type { PageAnnotation, TextFontFamily } from '../types/annotations';
import { LoadedPdfDocument, PdfAppError } from '../types/pdf';
import { validateLatinText } from '../utils/latinValidation';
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
import { ensureFontLoaded, getFontMeta, resolveFontVariant } from './fonts';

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

export function hasEffectiveAnnotations(annotations: PageAnnotation[]): boolean {
  return annotations.some(
    (ann) => ann.type === 'signature' || (ann.type === 'text' && ann.text.length > 0)
  );
}

/**
 * Exports the PDF bytes for download.
 * When no edits have been made, returns the exact original file bytes untouched.
 */
export async function exportPdfBytes(
  doc: LoadedPdfDocument,
  annotations: PageAnnotation[] = []
): Promise<Uint8Array> {
  if (!doc.hasEdits && !hasEffectiveAnnotations(annotations)) {
    return doc.originalBytes;
  }

  for (const ann of annotations) {
    if (ann.type === 'text' && ann.text.length > 0) {
      const validation = validateLatinText(ann.text);
      if (!validation.valid) {
        throw new PdfAppError(
          'UNSUPPORTED_CHARACTERS',
          validation.message ?? 'Unsupported characters in text annotation.'
        );
      }
    }
  }

  try {
    const pdfDoc = await PDFDocument.load(doc.originalBytes);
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

    for (const ann of annotations) {
      const pdfPage = pages[ann.pageNumber - 1];
      if (!pdfPage) continue;

      const cropBox = pdfPage.getCropBox();
      const rotation = normalizePageRotation(pdfPage.getRotation().angle);
      const visSize = getVisualPageSize(cropBox, rotation);

      if (ann.type === 'text') {
        if (ann.text.length === 0) continue;

        const font = await getFont(ann.fontFamily, ann.bold, ann.italic);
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

    return await pdfDoc.save();
  } catch (err) {
    if (err instanceof PdfAppError) throw err;
    const message = err instanceof Error ? err.message : 'Unknown export error';
    throw new PdfAppError('EXPORT_FAILED', `Could not export PDF: ${message}`);
  }
}
