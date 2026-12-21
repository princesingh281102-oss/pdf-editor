import type { TextFontFamily } from '../types/annotations';
import { getFontMeta } from './fonts';

export type PageRotation = 0 | 90 | 180 | 270;

export interface PdfBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfPoint {
  x: number;
  y: number;
}

export function normalizePageRotation(angle: number): PageRotation {
  const normalized = ((angle % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export function getVisualPageSize(cropBox: PdfBox, rotation: PageRotation): {
  width: number;
  height: number;
} {
  if (rotation === 90 || rotation === 270) {
    return { width: cropBox.height, height: cropBox.width };
  }
  return { width: cropBox.width, height: cropBox.height };
}

/**
 * Maps a point (vx, vy) in unzoomed visual top-left coordinates (points)
 * into raw pdf-lib page coordinates, accounting for CropBox offset and /Rotate.
 */
export function visualPointToPdfPoint(
  cropBox: PdfBox,
  rotation: PageRotation,
  vx: number,
  vy: number
): PdfPoint {
  const { width: boxW, height: boxH } = cropBox;
  let rx: number;
  let ry: number;

  switch (rotation) {
    case 90:
      rx = vy;
      ry = vx;
      break;
    case 180:
      rx = boxW - vx;
      ry = vy;
      break;
    case 270:
      rx = boxW - vy;
      ry = boxH - vx;
      break;
    case 0:
    default:
      rx = vx;
      ry = boxH - vy;
      break;
  }

  return {
    x: cropBox.x + rx,
    y: cropBox.y + ry,
  };
}

/**
 * Inverse of visualPointToPdfPoint: maps raw PDF user-space point (pdfX, pdfY)
 * into unzoomed visual top-left coordinates (vx, vy).
 */
export function pdfPointToVisualPoint(
  cropBox: PdfBox,
  rotation: PageRotation,
  pdfX: number,
  pdfY: number
): { vx: number; vy: number } {
  const rx = pdfX - cropBox.x;
  const ry = pdfY - cropBox.y;
  const { width: boxW, height: boxH } = cropBox;

  switch (rotation) {
    case 90:
      return { vx: ry, vy: rx };
    case 180:
      return { vx: boxW - rx, vy: ry };
    case 270:
      return { vx: boxH - ry, vy: boxW - rx };
    case 0:
    default:
      return { vx: rx, vy: boxH - ry };
  }
}

/**
 * Computes raw pdf-lib drawImage / drawRectangle origin and rotation angle
 * for a visual rectangle with top-left (vx, vy) and size (vw, vh).
 */
export function visualRectToPdfDrawParams(
  cropBox: PdfBox,
  rotation: PageRotation,
  vx: number,
  vy: number,
  vw: number,
  vh: number
): { x: number; y: number; width: number; height: number; rotateDegrees: PageRotation } {
  const bottomLeft = visualPointToPdfPoint(cropBox, rotation, vx, vy + vh);
  return {
    x: bottomLeft.x,
    y: bottomLeft.y,
    width: vw,
    height: vh,
    rotateDegrees: rotation,
  };
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16) / 255,
      g: parseInt(clean.slice(2, 4), 16) / 255,
      b: parseInt(clean.slice(4, 6), 16) / 255,
    };
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16) / 255,
      g: parseInt(clean[1] + clean[1], 16) / 255,
      b: parseInt(clean[2] + clean[2], 16) / 255,
    };
  }
  return { r: 0.08, g: 0.07, b: 0.18 };
}

export function getCssFontFamily(family: TextFontFamily): string {
  return getFontMeta(family).cssFamily;
}

export const TEXT_LINE_HEIGHT_FACTOR = 1.2;
export const TEXT_BASELINE_OFFSET_FACTOR = 0.92;

/**
 * Wraps text into lines that fit within maxWidthPt using a provided width measurer.
 */
export function wrapTextLines(
  text: string,
  maxWidthPt: number,
  measureWidth: (segment: string) => number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.length === 0) {
      lines.push('');
      continue;
    }

    const words = paragraph.split(/(\s+)/);
    let currentLine = '';

    for (const token of words) {
      if (token.length === 0) continue;
      const candidate = currentLine + token;
      if (currentLine.length === 0 || measureWidth(candidate) <= maxWidthPt) {
        currentLine = candidate;
      } else {
        lines.push(currentLine.trimEnd());
        const trimmedToken = token.trimStart();
        if (measureWidth(trimmedToken) <= maxWidthPt) {
          currentLine = trimmedToken;
        } else {
          // Break single very long word across lines if needed
          let chunk = '';
          for (const ch of trimmedToken) {
            if (chunk.length > 0 && measureWidth(chunk + ch) > maxWidthPt) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        }
      }
    }

    lines.push(currentLine.trimEnd());
  }

  return lines;
}

export interface InPlaceLineEditorLayout {
  angleDeg: number;
  isVertical: boolean;
  startLeftPx: number;
  startTopPx: number;
  fontSizePx: number;
  minWidthPx: number;
  maxWidthPx: number;
  buttonsBelow: boolean;
}

export function computeInPlaceLineEditorLayout(
  line: {
    width: number;
    height: number;
    baselineVx: number;
    baselineVy: number;
    fontSizePt: number;
    angleDeg?: number;
  },
  scale: number,
  displayWidth: number,
  displayHeight: number
): InPlaceLineEditorLayout {
  const angleDeg = line.angleDeg ?? 0;
  const isVertical = Math.abs(Math.sin((angleDeg * Math.PI) / 180)) > 0.7;
  const minWidthPx = Math.max(
    24,
    isVertical ? line.height * displayHeight : line.width * displayWidth
  );
  const fontSizePx = Math.max(6, line.fontSizePt * scale);
  const startLeftPx = line.baselineVx * scale;
  const startTopPx = line.baselineVy * scale;

  const BUTTONS_W = 54;
  const isNarrowViewport = displayWidth < 400;
  const buttonsBelow =
    !isVertical && isNarrowViewport && startLeftPx + minWidthPx + BUTTONS_W > displayWidth;

  let maxWidthPx: number;
  if (isVertical) {
    maxWidthPx =
      angleDeg >= 0
        ? Math.max(minWidthPx, startTopPx - 8)
        : Math.max(minWidthPx, displayHeight - startTopPx - 8);
  } else {
    maxWidthPx = Math.max(
      minWidthPx,
      displayWidth - startLeftPx - (buttonsBelow ? 6 : BUTTONS_W + 6)
    );
  }

  return {
    angleDeg,
    isVertical,
    startLeftPx,
    startTopPx,
    fontSizePx,
    minWidthPx,
    maxWidthPx,
    buttonsBelow,
  };
}
