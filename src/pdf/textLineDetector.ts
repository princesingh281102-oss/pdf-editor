import type { PDFDocumentProxy } from 'pdfjs-dist';
import { pdfjsLib } from './pdfjsConfig';
import { TEXT_BASELINE_OFFSET_FACTOR } from './coordinates';
import type { DetectedPdfLine, TextFontFamily } from '../types/annotations';

interface RawTextPiece {
  str: string;
  vx: number;
  vyBaseline: number;
  widthPt: number;
  fontSizePt: number;
  fontId: string;
  fontHint: string;
  color: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function mapPdfFontToClosest(rawName: string, styleFamily = ''): {
  fontFamily: TextFontFamily;
  bold: boolean;
  italic: boolean;
} {
  const combined = `${rawName} ${styleFamily}`.toLowerCase();
  const bold = /bold|black|heavy|semibold|demi|\b700\b|\b800\b/.test(combined);
  const italic = /italic|oblique|\bslant\b/.test(combined);

  if (/caveat|handwriting|script|brush/.test(combined)) {
    return { fontFamily: 'Caveat', bold, italic: false };
  }
  if (/merriweather/.test(combined)) {
    return { fontFamily: 'Merriweather', bold, italic };
  }
  if (/poppins/.test(combined)) {
    return { fontFamily: 'Poppins', bold, italic };
  }
  if (/lato/.test(combined)) {
    return { fontFamily: 'Lato', bold, italic };
  }
  if (/open\s*sans|opensans/.test(combined)) {
    return { fontFamily: 'Open Sans', bold, italic };
  }
  if (/roboto/.test(combined)) {
    return { fontFamily: 'Roboto', bold, italic };
  }
  if (/courier|consolas|mono|menlo|dejavu\s*sans\s*mono|liberation\s*mono/.test(combined)) {
    return { fontFamily: 'Courier', bold, italic };
  }
  const isSans = /sans-serif|arial|helvetica|calibri|segoe|verdana|tahoma|liberation\s*sans/.test(
    combined
  );
  if (!isSans && /times|\bserif\b|georgia|garamond|cambria|palatino|charter/.test(combined)) {
    return { fontFamily: 'Times', bold, italic };
  }
  return { fontFamily: 'Helvetica', bold, italic };
}

async function extractTextColorsSequence(
  page: Awaited<ReturnType<PDFDocumentProxy['getPage']>>
): Promise<string[]> {
  try {
    const opList = await page.getOperatorList();
    const { OPS } = pdfjsLib;
    const stack: string[] = [];
    let currentColor = '#14132E';
    const colors: string[] = [];

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        stack.push(currentColor);
      } else if (fn === OPS.restore) {
        currentColor = stack.pop() ?? '#14132E';
      } else if (fn === OPS.setFillRGBColor && Array.isArray(args)) {
        if (args.length === 1 && typeof args[0] === 'string') {
          currentColor = args[0];
        } else if (args.length >= 3) {
          const scale = args[0] <= 1 && args[1] <= 1 && args[2] <= 1 ? 255 : 1;
          currentColor = rgbToHex(args[0] * scale, args[1] * scale, args[2] * scale);
        }
      } else if (fn === OPS.setFillGray && Array.isArray(args) && args.length >= 1) {
        const v = Math.round(Math.max(0, Math.min(1, Number(args[0]))) * 255);
        currentColor = rgbToHex(v, v, v);
      } else if (fn === OPS.setFillCMYKColor && Array.isArray(args) && args.length >= 4) {
        const [c, m, y, k] = args.map((v) => Math.max(0, Math.min(1, Number(v))));
        const r = 255 * (1 - c) * (1 - k);
        const g = 255 * (1 - m) * (1 - k);
        const b = 255 * (1 - y) * (1 - k);
        currentColor = rgbToHex(r, g, b);
      } else if (
        fn === OPS.showText ||
        fn === OPS.showSpacedText ||
        fn === OPS.nextLineShowText ||
        fn === OPS.nextLineSetSpacingShowText
      ) {
        colors.push(currentColor);
      }
    }
    return colors;
  } catch {
    return [];
  }
}

export async function detectPageTextLines(
  pdfjsDoc: PDFDocumentProxy,
  pageNumber: number
): Promise<DetectedPdfLine[]> {
  const page = await pdfjsDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  const opColors = await extractTextColorsSequence(page);

  const pieces: RawTextPiece[] = [];
  let colorIdx = 0;

  for (const rawItem of textContent.items) {
    if (!('str' in rawItem)) continue;
    const str = rawItem.str;
    if (str.length === 0) continue;

    const assignedColor = opColors[colorIdx] ?? '#14132E';
    colorIdx += 1;

    if (str.trim().length === 0) continue;

    const [vx, vyBaseline] = viewport.convertToViewportPoint(
      rawItem.transform[4],
      rawItem.transform[5]
    );

    const fontSizePt = Math.max(
      4,
      Math.hypot(rawItem.transform[0], rawItem.transform[1]) || rawItem.height || 12
    );
    const widthPt = Math.max(1, rawItem.width || str.length * fontSizePt * 0.5);

    let fontHint = '';
    try {
      if (page.commonObjs.has(rawItem.fontName)) {
        const fontObj = page.commonObjs.get(rawItem.fontName) as { name?: string } | undefined;
        if (fontObj?.name) fontHint = fontObj.name;
      }
    } catch {
      // Ignore unloaded font objects
    }

    const styleFamily = textContent.styles[rawItem.fontName]?.fontFamily ?? '';

    pieces.push({
      str,
      vx,
      vyBaseline,
      widthPt,
      fontSizePt,
      fontId: rawItem.fontName,
      fontHint: `${fontHint} ${styleFamily}`.trim(),
      color: assignedColor,
    });
  }

  // Group pieces sharing the same visual horizontal baseline into lines
  pieces.sort((a, b) => {
    const dy = a.vyBaseline - b.vyBaseline;
    if (Math.abs(dy) > Math.max(3, Math.min(a.fontSizePt, b.fontSizePt) * 0.4)) {
      return dy;
    }
    return a.vx - b.vx;
  });

  const groups: RawTextPiece[][] = [];
  for (const piece of pieces) {
    const lastGroup = groups[groups.length - 1];
    if (!lastGroup) {
      groups.push([piece]);
      continue;
    }
    const ref = lastGroup[0];
    const tol = Math.max(3, Math.min(ref.fontSizePt, piece.fontSizePt) * 0.4);
    if (Math.abs(piece.vyBaseline - ref.vyBaseline) <= tol) {
      lastGroup.push(piece);
    } else {
      groups.push([piece]);
    }
  }

  const segments: RawTextPiece[][] = [];
  for (const row of groups) {
    const sorted = row.sort((a, b) => a.vx - b.vx);
    let currentSeg: RawTextPiece[] = [sorted[0]];
    let prevEnd = sorted[0].vx + sorted[0].widthPt;
    let prevSize = sorted[0].fontSizePt;

    for (let j = 1; j < sorted.length; j++) {
      const piece = sorted[j];
      const gap = piece.vx - prevEnd;
      if (gap > Math.max(20, Math.max(prevSize, piece.fontSizePt) * 2.2)) {
        segments.push(currentSeg);
        currentSeg = [piece];
      } else {
        currentSeg.push(piece);
      }
      prevEnd = Math.max(prevEnd, piece.vx + piece.widthPt);
      prevSize = piece.fontSizePt;
    }
    segments.push(currentSeg);
  }

  const lines: DetectedPdfLine[] = [];
  for (let i = 0; i < segments.length; i++) {
    const group = segments[i];
    const first = group[0];

    let joinedText = '';
    let prevEnd = first.vx;
    for (let j = 0; j < group.length; j++) {
      const p = group[j];
      if (j > 0) {
        const gap = p.vx - prevEnd;
        if (gap > p.fontSizePt * 0.22 && !joinedText.endsWith(' ') && !p.str.startsWith(' ')) {
          joinedText += ' ';
        }
      }
      joinedText += p.str;
      prevEnd = Math.max(prevEnd, p.vx + p.widthPt);
    }

    const trimmed = joinedText.trim();
    if (!trimmed) continue;

    const minVx = Math.min(...group.map((g) => g.vx));
    const maxVx = Math.max(...group.map((g) => g.vx + g.widthPt));
    const avgBaselineVy =
      group.reduce((acc, g) => acc + g.vyBaseline, 0) / group.length;
    const maxFontSizePt = Math.max(...group.map((g) => g.fontSizePt));
    const topVy = Math.max(0, avgBaselineVy - maxFontSizePt * TEXT_BASELINE_OFFSET_FACTOR);
    const boxHeightPt = maxFontSizePt * 1.25;

    const mapped = mapPdfFontToClosest(first.fontHint);

    lines.push({
      id: `line-${pageNumber}-${i}`,
      pageNumber,
      text: trimmed,
      x: Math.max(0, minVx / Math.max(1, viewport.width)),
      y: Math.max(0, topVy / Math.max(1, viewport.height)),
      width: Math.min(1, Math.max(0.02, (maxVx - minVx) / Math.max(1, viewport.width))),
      height: Math.min(1, Math.max(0.015, boxHeightPt / Math.max(1, viewport.height))),
      baselineVx: minVx,
      baselineVy: avgBaselineVy,
      fontSizePt: Math.round(maxFontSizePt * 10) / 10,
      detectedFontName: first.fontHint || first.fontId,
      fontFamily: mapped.fontFamily,
      bold: mapped.bold,
      italic: mapped.italic,
      color: first.color,
    });
  }

  return lines;
}
