import { describe, expect, it } from 'vitest';
import {
  getVisualPageSize,
  parseHexColor,
  visualPointToPdfPoint,
  visualRectToPdfDrawParams,
  wrapTextLines,
} from './coordinates';

describe('coordinates', () => {
  it('maps visual points accurately across 0, 90, 180, and 270 degree rotations with CropBox offset', () => {
    const cropBox = { x: 10, y: 20, width: 600, height: 800 };

    // 0°: visual (50, 100) -> raw (10 + 50, 20 + 800 - 100)
    expect(visualPointToPdfPoint(cropBox, 0, 50, 100)).toEqual({ x: 60, y: 720 });
    expect(getVisualPageSize(cropBox, 0)).toEqual({ width: 600, height: 800 });

    // 90° CW: visual (0,0) -> raw bottom-left (10,20); visual (50,100) -> raw (110, 70)
    expect(visualPointToPdfPoint(cropBox, 90, 0, 0)).toEqual({ x: 10, y: 20 });
    expect(visualPointToPdfPoint(cropBox, 90, 50, 100)).toEqual({ x: 110, y: 70 });
    expect(getVisualPageSize(cropBox, 90)).toEqual({ width: 800, height: 600 });

    // 180°: visual (0,0) -> raw bottom-right (610, 20); visual (50,100) -> raw (560, 120)
    expect(visualPointToPdfPoint(cropBox, 180, 0, 0)).toEqual({ x: 610, y: 20 });
    expect(visualPointToPdfPoint(cropBox, 180, 50, 100)).toEqual({ x: 560, y: 120 });
    expect(getVisualPageSize(cropBox, 180)).toEqual({ width: 600, height: 800 });

    // 270° CW: visual (0,0) -> raw top-right (610, 820); visual (50,100) -> raw (510, 770)
    expect(visualPointToPdfPoint(cropBox, 270, 0, 0)).toEqual({ x: 610, y: 820 });
    expect(visualPointToPdfPoint(cropBox, 270, 50, 100)).toEqual({ x: 510, y: 770 });
    expect(getVisualPageSize(cropBox, 270)).toEqual({ width: 800, height: 600 });
  });

  it('computes drawImage rect params from visual top-left box', () => {
    const cropBox = { x: 0, y: 0, width: 600, height: 800 };
    const params = visualRectToPdfDrawParams(cropBox, 0, 100, 150, 200, 80);
    expect(params).toEqual({
      x: 100,
      y: 570,
      width: 200,
      height: 80,
      rotateDegrees: 0,
    });
  });

  it('parses hex colors and wraps text lines cleanly', () => {
    const color = parseHexColor('#2B2A6F');
    expect(color.r).toBeCloseTo(0x2b / 255, 4);
    expect(color.g).toBeCloseTo(0x2a / 255, 4);
    expect(color.b).toBeCloseTo(0x6f / 255, 4);

    const lines = wrapTextLines('Hello world from KagazPDF', 100, (s) => s.length * 10);
    expect(lines).toEqual(['Hello', 'world from', 'KagazPDF']);
  });
});
