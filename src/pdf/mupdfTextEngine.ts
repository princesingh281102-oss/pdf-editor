import type { DetectedPdfLine, PdfTextEdit, TextFontFamily } from '../types/annotations';
import { PdfAppError } from '../types/pdf';
import { stripLeadingBullet } from '../utils/latinValidation';

const LEADING_BULLET_CHAR_SET = new Set(['●', '•', '▪', '◦', '‣', '⁃', '∙']);
const COMMON_PDF_SYMBOL_PROBE = '●•▪◦‣⁃–—€©®™✓✔→←↑↓★☆§°±×÷';

export type MuPdfQuad = [number, number, number, number, number, number, number, number];

export interface MuPdfLineRemovalReport {
  lineId: string;
  text: string;
  strategy: 'mupdf-redact';
  quadCount: number;
  removed: boolean;
}

interface CharSample {
  c: string;
  origin: [number, number];
  quad: MuPdfQuad;
  fontName: string;
  isBold: boolean;
  isItalic: boolean;
  isSerif: boolean;
  isMono: boolean;
  size: number;
  colorHex: string;
}

let mupdfModulePromise: Promise<typeof import('mupdf')> | null = null;
let firstWasmLoadMs: number | null = null;

export function getMuPdfWasmLoadMs(): number | null {
  return firstWasmLoadMs;
}

/**
 * Checks whether the current browser provides the WebAssembly + BigInt APIs
 * required by MuPDF WASM (Chrome Android 85+, iOS Safari 15+, Firefox 78+).
 */
export function getMuPdfBrowserSupportError(): string | null {
  if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') {
    return 'Edit existing text requires WebAssembly, which this browser does not support. You can still view, add new text, sign, and download PDFs.';
  }
  if (
    typeof BigInt !== 'function' ||
    typeof BigInt64Array !== 'function' ||
    typeof BigUint64Array !== 'function'
  ) {
    return 'Edit existing text requires newer browser support (BigInt / WebAssembly 64-bit). You can still view, add new text, sign, and download PDFs.';
  }
  return null;
}

export function classifyMuPdfLoadError(err: unknown): PdfAppError {
  if (err instanceof PdfAppError) return err;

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
  const combined = `${name} ${message}`;

  if (
    /CompileError|LinkError|SyntaxError|unexpected reserved word|await is only|bigint|webassembly|wasm/i.test(
      combined
    )
  ) {
    return new PdfAppError(
      'LOAD_FAILED',
      'This browser cannot run the existing-text editor (WebAssembly or JavaScript feature unsupported). Viewing, adding new text, signatures, and downloading still work.'
    );
  }

  if (/memory|allocation|oom|rangeerror/i.test(combined)) {
    return new PdfAppError(
      'LOAD_FAILED',
      'Not enough browser memory to start the existing-text editor on this device.'
    );
  }

  return new PdfAppError(
    'LOAD_FAILED',
    'Could not load the existing-text editor. Please check your connection or try another browser.'
  );
}

export async function loadMuPdf(): Promise<typeof import('mupdf')> {
  const unsupported = getMuPdfBrowserSupportError();
  if (unsupported) {
    throw new PdfAppError('LOAD_FAILED', unsupported);
  }

  if (!mupdfModulePromise) {
    const t0 = performance.now();
    mupdfModulePromise = import('mupdf')
      .then((mod) => {
        firstWasmLoadMs = performance.now() - t0;
        return mod;
      })
      .catch((err) => {
        mupdfModulePromise = null;
        throw classifyMuPdfLoadError(err);
      });
  }
  return mupdfModulePromise;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function muPdfColorToHex(color: number[] | undefined): string {
  if (!color || color.length === 0) return '#000000';
  if (color.length === 1) {
    const v = color[0] <= 1 ? color[0] * 255 : color[0];
    return rgbToHex(v, v, v);
  }
  if (color.length >= 4) {
    const [c, m, y, k] = color.slice(0, 4).map((v) => Math.max(0, Math.min(1, v)));
    return rgbToHex(255 * (1 - c) * (1 - k), 255 * (1 - m) * (1 - k), 255 * (1 - y) * (1 - k));
  }
  const scale = color[0] <= 1 && color[1] <= 1 && color[2] <= 1 ? 255 : 1;
  return rgbToHex(color[0] * scale, color[1] * scale, color[2] * scale);
}

function stripSubsetPrefix(name: string): string {
  const plusIdx = name.indexOf('+');
  return plusIdx > 0 && plusIdx <= 7 ? name.slice(plusIdx + 1) : name;
}

export function mapMuPdfFontToClosest(
  rawName: string,
  flags: { isBold: boolean; isItalic: boolean; isSerif: boolean; isMono: boolean }
): {
  cleanName: string;
  fontFamily: TextFontFamily;
  bold: boolean;
  italic: boolean;
} {
  const cleanName = stripSubsetPrefix(rawName || 'Unknown');
  const lower = cleanName.toLowerCase();
  const bold =
    flags.isBold || /bold|black|heavy|semibold|demi|[-_]dem\b|\b700\b|\b800\b/.test(lower);
  const italic = flags.isItalic || /italic|oblique|\bslant\b/.test(lower);

  if (/caveat|handwriting|script|brush/.test(lower)) {
    return { cleanName, fontFamily: 'Caveat', bold, italic: false };
  }
  if (/merriweather/.test(lower)) {
    return { cleanName, fontFamily: 'Merriweather', bold, italic };
  }
  if (/poppins/.test(lower)) {
    return { cleanName, fontFamily: 'Poppins', bold, italic };
  }
  if (/lato/.test(lower)) {
    return { cleanName, fontFamily: 'Lato', bold, italic };
  }
  if (/open\s*sans|opensans/.test(lower)) {
    return { cleanName, fontFamily: 'Open Sans', bold, italic };
  }
  if (/roboto/.test(lower)) {
    return { cleanName, fontFamily: 'Roboto', bold, italic };
  }
  if (flags.isMono || /courier|consolas|mono|menlo/.test(lower)) {
    return { cleanName, fontFamily: 'Courier', bold, italic };
  }
  const isExplicitSans =
    /sans|arial|helvetica|calibri|gothic|segoe|verdana|tahoma|futura|inter/.test(lower);
  if (isExplicitSans) {
    return { cleanName, fontFamily: 'Helvetica', bold, italic };
  }
  if (flags.isSerif || /times|serif|georgia|garamond|cambria|palatino|charter/.test(lower)) {
    return { cleanName, fontFamily: 'Times', bold, italic };
  }
  return { cleanName, fontFamily: 'Helvetica', bold, italic };
}

function quadBounds(quads: MuPdfQuad[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const q of quads) {
    for (let i = 0; i < 8; i += 2) {
      x0 = Math.min(x0, q[i]);
      x1 = Math.max(x1, q[i]);
      y0 = Math.min(y0, q[i + 1]);
      y1 = Math.max(y1, q[i + 1]);
    }
  }
  return [x0, y0, x1, y1];
}

function insetQuadVertically(q: MuPdfQuad, fraction = 0.08): MuPdfQuad {
  // q = [ulx, uly, urx, ury, llx, lly, lrx, lry]
  const lx = q[4] - q[0];
  const ly = q[5] - q[1];
  const rx = q[6] - q[2];
  const ry = q[7] - q[3];
  return [
    q[0] + lx * fraction,
    q[1] + ly * fraction,
    q[2] + rx * fraction,
    q[3] + ry * fraction,
    q[4] - lx * fraction,
    q[5] - ly * fraction,
    q[6] - rx * fraction,
    q[7] - ry * fraction,
  ];
}

function mergeCharsToSegmentQuad(chars: CharSample[], dirX: number, dirY: number): MuPdfQuad {
  // Project all character quads onto (dir, perp) to build a single tight oriented quad
  const perpX = -dirY;
  const perpY = dirX;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const ch of chars) {
    const q = ch.quad;
    for (let i = 0; i < 8; i += 2) {
      const px = q[i];
      const py = q[i + 1];
      const u = px * dirX + py * dirY;
      const v = px * perpX + py * perpY;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }
  const height = Math.max(0.5, maxV - minV);
  const vPad = height * 0.08;
  const vTop = minV + vPad;
  const vBot = maxV - vPad;
  const toXY = (u: number, v: number): [number, number] => [
    u * dirX + v * perpX,
    u * dirY + v * perpY,
  ];
  const [ulx, uly] = toXY(minU, vTop);
  const [urx, ury] = toXY(maxU, vTop);
  const [llx, lly] = toXY(minU, vBot);
  const [lrx, lry] = toXY(maxU, vBot);
  return insetQuadVertically([ulx, uly, urx, ury, llx, lly, lrx, lry], 0);
}

function splitCharsByColumnGap(chars: CharSample[], dirX: number, dirY: number): CharSample[][] {
  if (chars.length === 0) return [];
  const groups: CharSample[][] = [];
  let current: CharSample[] = [chars[0]];

  const maxUOf = (ch: CharSample) => {
    let m = -Infinity;
    for (let i = 0; i < 8; i += 2) {
      m = Math.max(m, ch.quad[i] * dirX + ch.quad[i + 1] * dirY);
    }
    return m;
  };
  const minUOf = (ch: CharSample) => {
    let m = Infinity;
    for (let i = 0; i < 8; i += 2) {
      m = Math.min(m, ch.quad[i] * dirX + ch.quad[i + 1] * dirY);
    }
    return m;
  };

  let curMaxU = maxUOf(chars[0]);
  for (let i = 1; i < chars.length; i++) {
    const ch = chars[i];
    const nextMinU = minUOf(ch);
    const maxSize = Math.max(ch.size, current[current.length - 1].size);
    const gap = nextMinU - curMaxU;
    if (gap > Math.max(18, maxSize * 2.2)) {
      groups.push(current);
      current = [ch];
      curMaxU = maxUOf(ch);
    } else {
      current.push(ch);
      curMaxU = Math.max(curMaxU, maxUOf(ch));
    }
  }
  groups.push(current);
  return groups;
}

export async function detectPageTextLinesWithMuPdf(
  pdfBytes: Uint8Array,
  pageNumber: number
): Promise<DetectedPdfLine[]> {
  const mupdf = await loadMuPdf();
  const doc = new mupdf.PDFDocument(pdfBytes);
  try {
    const page = doc.loadPage(pageNumber - 1);
    const bounds = page.getBounds();
    const stext = page.toStructuredText('preserve-whitespace');

    interface RawMuPdfLine {
      dirX: number;
      dirY: number;
      chars: CharSample[];
    }
    const rawLines: RawMuPdfLine[] = [];
    let currentLine: RawMuPdfLine | null = null;
    const fontSupportedSymbolCache = new Map<string, string>();

    stext.walk({
      beginLine(_bbox, _wmode, direction) {
        const len = Math.hypot(direction[0], direction[1]) || 1;
        currentLine = {
          dirX: direction[0] / len,
          dirY: direction[1] / len,
          chars: [],
        };
      },
      onChar(c, origin, font, size, quad, color) {
        if (!currentLine) return;
        const fontName = font.getName();
        if (!fontSupportedSymbolCache.has(fontName)) {
          let supported = '';
          for (const sym of COMMON_PDF_SYMBOL_PROBE) {
            try {
              if (font.encodeCharacter(sym) > 0) {
                supported += sym;
              }
            } catch {
              // Ignore probe errors
            }
          }
          fontSupportedSymbolCache.set(fontName, supported);
        }

        currentLine.chars.push({
          c,
          origin: [origin[0], origin[1]],
          quad: [quad[0], quad[1], quad[2], quad[3], quad[4], quad[5], quad[6], quad[7]],
          fontName,
          isBold: font.isBold(),
          isItalic: font.isItalic(),
          isSerif: font.isSerif(),
          isMono: font.isMono(),
          size,
          colorHex: muPdfColorToHex(color),
        });
      },
      endLine() {
        if (currentLine && currentLine.chars.length > 0) {
          rawLines.push(currentLine);
        }
        currentLine = null;
      },
    });

    const detected: DetectedPdfLine[] = [];
    let counter = 0;

    for (const raw of rawLines) {
      const segments = splitCharsByColumnGap(raw.chars, raw.dirX, raw.dirY);
      const angleRad = Math.atan2(-raw.dirY, raw.dirX);
      let angleDeg = Math.round((angleRad * 180) / Math.PI * 10) / 10;
      if (Math.abs(angleDeg) < 0.5) angleDeg = 0;

      for (const seg of segments) {
        // Trim leading/trailing whitespace chars
        let start = 0;
        while (start < seg.length && !seg[start].c.trim()) start++;
        let end = seg.length - 1;
        while (end >= start && !seg[end].c.trim()) end--;
        const trimmed = seg.slice(start, end + 1);
        if (trimmed.length === 0) continue;

        const cleanVisibleStr = (ch: CharSample) =>
          ch.c.replace(/[\u200B-\u200D\uFEFF]/g, '');

        const rawText = trimmed.map(cleanVisibleStr).join('');
        if (!rawText.trim()) continue;

        // Dominant style/color across visible chars (majority vote)
        const visible = trimmed.filter((ch) => cleanVisibleStr(ch).trim().length > 0);
        if (visible.length === 0) continue;

        const firstVis = visible[0];
        const hasLeadingBullet =
          LEADING_BULLET_CHAR_SET.has(firstVis.c) && visible.length > 1;

        const bodyFirstVis = hasLeadingBullet ? visible[1] : firstVis;
        const styleSamples = hasLeadingBullet ? visible.slice(1) : visible;

        let displayText = rawText;
        let leadingBullet: DetectedPdfLine['leadingBullet'];
        const visW = Math.max(1, bounds[2] - bounds[0]);
        const visH = Math.max(1, bounds[3] - bounds[1]);

        if (hasLeadingBullet) {
          const bodyStartIdx = trimmed.indexOf(bodyFirstVis);
          const bodyChars = bodyStartIdx >= 0 ? trimmed.slice(bodyStartIdx) : trimmed.slice(1);
          const bodyText = bodyChars.map(cleanVisibleStr).join('').trimStart();
          displayText = `${firstVis.c} ${bodyText}`;

          const bulletQuad = mergeCharsToSegmentQuad([firstVis], raw.dirX, raw.dirY);
          const bodyQuad = mergeCharsToSegmentQuad(bodyChars, raw.dirX, raw.dirY);
          const [bodyBx0] = quadBounds([bodyQuad]);
          leadingBullet = {
            char: firstVis.c,
            quad: bulletQuad,
            bodyQuad,
            bodyX: Math.max(0, Math.min(1, (bodyBx0 - bounds[0]) / visW)),
            bodyBaselineVx: bodyFirstVis.origin[0] - bounds[0],
            bodyBaselineVy: bodyFirstVis.origin[1] - bounds[1],
          };
        }

        const fontCounts = new Map<string, { sample: CharSample; count: number }>();
        const colorCounts = new Map<string, number>();
        const supportedSet = new Set<string>();
        let boldCount = 0;
        let italicCount = 0;
        let sizeSum = 0;

        for (const ch of visible) {
          const chClean = cleanVisibleStr(ch);
          if (chClean) supportedSet.add(chClean);
          const probed = fontSupportedSymbolCache.get(ch.fontName);
          if (probed) {
            for (const s of probed) supportedSet.add(s);
          }
        }

        for (const ch of styleSamples) {
          const key = `${ch.fontName}|${ch.isBold}|${ch.isItalic}|${ch.isSerif}|${ch.isMono}`;
          const prev = fontCounts.get(key);
          if (prev) prev.count++;
          else fontCounts.set(key, { sample: ch, count: 1 });

          colorCounts.set(ch.colorHex, (colorCounts.get(ch.colorHex) ?? 0) + 1);
          if (ch.isBold || /bold|black|heavy|semibold|demi|[-_]dem\b/i.test(ch.fontName)) boldCount++;
          if (ch.isItalic || /italic|oblique/i.test(ch.fontName)) italicCount++;
          sizeSum += ch.size;
        }

        let dominantSample = bodyFirstVis;
        let maxFontCount = -1;
        for (const entry of fontCounts.values()) {
          if (entry.count > maxFontCount) {
            maxFontCount = entry.count;
            dominantSample = entry.sample;
          }
        }

        let dominantColor = bodyFirstVis.colorHex;
        let maxColorCount = -1;
        for (const [hex, cnt] of colorCounts.entries()) {
          if (cnt > maxColorCount) {
            maxColorCount = cnt;
            dominantColor = hex;
          }
        }

        const mapped = mapMuPdfFontToClosest(dominantSample.fontName, {
          isBold: boldCount > styleSamples.length / 2,
          isItalic: italicCount > styleSamples.length / 2,
          isSerif: dominantSample.isSerif,
          isMono: dominantSample.isMono,
        });

        const avgSize = Math.max(
          6,
          Math.round((sizeSum / Math.max(1, styleSamples.length)) * 10) / 10
        );
        const segQuad = mergeCharsToSegmentQuad(trimmed, raw.dirX, raw.dirY);
        const [bx0, by0, bx1, by1] = quadBounds([segQuad]);

        const baselineVx = firstVis.origin[0] - bounds[0];
        const baselineVy = bodyFirstVis.origin[1] - bounds[1];
        const widthPt = Math.max(4, bx1 - bx0);
        const heightPt = Math.max(4, by1 - by0);

        detected.push({
          id: `line-${pageNumber}-${counter++}`,
          pageNumber,
          text: displayText,
          x: Math.max(0, Math.min(1, (bx0 - bounds[0]) / visW)),
          y: Math.max(0, Math.min(1, (by0 - bounds[1]) / visH)),
          width: Math.max(0.004, Math.min(1, widthPt / visW)),
          height: Math.max(0.004, Math.min(1, heightPt / visH)),
          baselineVx,
          baselineVy,
          fontSizePt: avgSize,
          detectedFontName: mapped.cleanName,
          fontFamily: mapped.fontFamily,
          bold: mapped.bold,
          italic: mapped.italic,
          color: dominantColor,
          angleDeg,
          quads: [segQuad],
          leadingBullet,
          pdfSupportedChars: Array.from(supportedSet).join(''),
        });
      }
    }

    deoverlapLineBoxes(detected);
    return detected;
  } finally {
    doc.destroy();
  }
}

/**
 * Splits any overlapping clickable line rectangles at their midpoint so tightly
 * spaced lines (or adjacent vertical margin columns) do not steal each other's clicks.
 */
export function deoverlapLineBoxes(lines: DetectedPdfLine[]): void {
  const MIN_SIZE = 0.003;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i];
      const b = lines[j];
      const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      if (ox <= 0.0001) continue;
      const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (oy <= 0.0001) continue;

      if (oy <= ox) {
        const aTop = a.y <= b.y;
        const upper = aTop ? a : b;
        const lower = aTop ? b : a;
        const midY = (Math.max(upper.y, lower.y) + Math.min(upper.y + upper.height, lower.y + lower.height)) / 2;
        const lowerBottom = lower.y + lower.height;
        upper.height = Math.max(MIN_SIZE, midY - upper.y);
        const newLowerY = Math.min(lowerBottom - MIN_SIZE, midY);
        lower.y = newLowerY;
        lower.height = Math.max(MIN_SIZE, lowerBottom - newLowerY);
      } else {
        const aLeft = a.x <= b.x;
        const left = aLeft ? a : b;
        const right = aLeft ? b : a;
        const midX = (Math.max(left.x, right.x) + Math.min(left.x + left.width, right.x + right.width)) / 2;
        const rightEnd = right.x + right.width;
        left.width = Math.max(MIN_SIZE, midX - left.x);
        const newRightX = Math.min(rightEnd - MIN_SIZE, midX);
        right.x = newRightX;
        right.width = Math.max(MIN_SIZE, rightEnd - newRightX);
      }
    }
  }
}

export async function applyMuPdfRedactions(
  pdfBytes: Uint8Array,
  edits: PdfTextEdit[]
): Promise<{ redactedBytes: Uint8Array; reports: MuPdfLineRemovalReport[] }> {
  if (edits.length === 0) {
    return { redactedBytes: pdfBytes, reports: [] };
  }

  const mupdf = await loadMuPdf();
  const doc = new mupdf.PDFDocument(pdfBytes);
  const reports: MuPdfLineRemovalReport[] = [];

  try {
    const byPage = new Map<number, PdfTextEdit[]>();
    for (const edit of edits) {
      const list = byPage.get(edit.pageNumber) ?? [];
      list.push(edit);
      byPage.set(edit.pageNumber, list);
    }

    for (const [pageNumber, pageEdits] of byPage.entries()) {
      const page = doc.loadPage(pageNumber - 1);
      const bounds = page.getBounds();
      const visW = Math.max(1, bounds[2] - bounds[0]);
      const visH = Math.max(1, bounds[3] - bounds[1]);

      for (const edit of pageEdits) {
        const line = edit.originalLine;
        const annot = page.createAnnotation('Redact');
        const x0 = bounds[0] + line.x * visW;
        const y0 = bounds[1] + line.y * visH;
        const x1 = x0 + line.width * visW;
        const y1 = y0 + line.height * visH;

        const keepLeadingBullet =
          edit.action === 'replace' &&
          line.leadingBullet &&
          stripLeadingBullet(edit.replacementText).bulletChar === line.leadingBullet.char;

        const quads: MuPdfQuad[] = keepLeadingBullet
          ? [line.leadingBullet!.bodyQuad]
          : line.quads && line.quads.length > 0
            ? line.quads
            : [[x0, y0, x1, y0, x0, y1, x1, y1]];
        annot.setQuadPoints(quads);
        annot.setRect(quadBounds(quads));
        annot.update();

        reports.push({
          lineId: line.id,
          text: line.text,
          strategy: 'mupdf-redact',
          quadCount: quads.length,
          removed: true,
        });
      }

      // black_boxes=false keeps underlying background/table fills intact;
      // REDACT_IMAGE_NONE & REDACT_LINE_ART_NONE preserve images/table borders/lines;
      // REDACT_TEXT_REMOVE permanently strips the underlying text operators.
      page.applyRedactions(
        false,
        mupdf.PDFPage.REDACT_IMAGE_NONE,
        mupdf.PDFPage.REDACT_LINE_ART_NONE,
        mupdf.PDFPage.REDACT_TEXT_REMOVE
      );
      page.update();
    }

    const buf = doc.saveToBuffer('compress');
    const out = buf.asUint8Array().slice();
    buf.destroy();
    return { redactedBytes: out, reports };
  } finally {
    doc.destroy();
  }
}
