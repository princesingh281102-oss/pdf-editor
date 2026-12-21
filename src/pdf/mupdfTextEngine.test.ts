import { describe, expect, it } from 'vitest';
import { deoverlapLineBoxes, mapMuPdfFontToClosest } from './mupdfTextEngine';
import type { DetectedPdfLine } from '../types/annotations';

function makeLine(id: string, x: number, y: number, width: number, height: number): DetectedPdfLine {
  return {
    id,
    pageNumber: 1,
    text: id,
    x,
    y,
    width,
    height,
    baselineVx: x * 612,
    baselineVy: (y + height) * 792,
    fontSizePt: 10,
    detectedFontName: 'Helvetica',
    fontFamily: 'Helvetica',
    bold: false,
    italic: false,
    color: '#000000',
  };
}

describe('deoverlapLineBoxes', () => {
  it('splits vertically overlapping dense horizontal lines at midpoint', () => {
    const lines = [
      makeLine('line-1', 0.1, 0.2, 0.6, 0.025),
      makeLine('line-2', 0.1, 0.218, 0.6, 0.025),
    ];
    deoverlapLineBoxes(lines);
    expect(lines[0].y + lines[0].height).toBeCloseTo(lines[1].y, 6);
    expect(lines[1].y + lines[1].height).toBeCloseTo(0.243, 6);
  });

  it('splits horizontally overlapping adjacent vertical columns at midpoint', () => {
    const lines = [
      makeLine('col-left', 0.04, 0.25, 0.02, 0.15),
      makeLine('col-right', 0.052, 0.2, 0.02, 0.25),
    ];
    deoverlapLineBoxes(lines);
    expect(lines[0].x + lines[0].width).toBeCloseTo(lines[1].x, 6);
  });
});

describe('mapMuPdfFontToClosest', () => {
  it('detects bold and keeps explicit sans fonts as Helvetica even if isSerif is set', () => {
    const arialBold = mapMuPdfFontToClosest('ABCDEE+Arial-BoldMT', {
      isBold: true,
      isItalic: false,
      isSerif: false,
      isMono: false,
    });
    expect(arialBold).toEqual({
      cleanName: 'Arial-BoldMT',
      fontFamily: 'Helvetica',
      bold: true,
      italic: false,
    });

    const dejavuSans = mapMuPdfFontToClosest('DejaVuSans', {
      isBold: false,
      isItalic: false,
      isSerif: true,
      isMono: false,
    });
    expect(dejavuSans.fontFamily).toBe('Helvetica');

    const franklinDem = mapMuPdfFontToClosest('ITCFranklinGothicStd-Dem', {
      isBold: false,
      isItalic: false,
      isSerif: true,
      isMono: false,
    });
    expect(franklinDem.fontFamily).toBe('Helvetica');
    expect(franklinDem.bold).toBe(true);
  });
});
