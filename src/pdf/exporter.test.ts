/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { degrees, PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { exportPdfBytes } from './exporter';
import { seedFontBytesCache } from './fonts';
import { TEXT_BASELINE_OFFSET_FACTOR } from './coordinates';
import { PdfAppError, type LoadedPdfDocument } from '../types/pdf';
import type { PageAnnotation, TextFontFamily } from '../types/annotations';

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

    const exported = await exportPdfBytes(doc, []);
    expect(exported).toBe(originalBytes);
    expect(Array.from(exported)).toEqual(Array.from(originalBytes));
  });

  it('throws a clear UNSUPPORTED_CHARACTERS error for non-Latin text instead of failing blindly', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([400, 400]);
    const originalBytes = await pdf.save();

    const doc: LoadedPdfDocument = {
      fileName: 'sample.pdf',
      fileSizeBytes: originalBytes.byteLength,
      originalBytes,
      pdfjsDoc: {} as PDFDocumentProxy,
      pages: [{ id: 'page-1', pageNumber: 1, widthPt: 400, heightPt: 400, rotation: 0 }],
      hasEdits: true,
      dispose: async () => {},
    };

    const annotations: PageAnnotation[] = [
      {
        id: 't1',
        type: 'text',
        pageNumber: 1,
        x: 0.1,
        y: 0.1,
        width: 0.4,
        text: 'Hello 😀',
        fontFamily: 'Helvetica',
        fontSizePt: 16,
        color: '#14132E',
        bold: false,
        italic: false,
      },
    ];

    await expect(exportPdfBytes(doc, annotations)).rejects.toThrowError(PdfAppError);
    await expect(exportPdfBytes(doc, annotations)).rejects.toThrow(
      /English and Western Latin characters only/i
    );
  });

  it('places exported text at matching visual coordinates across 0, 90, 180, and 270 degree rotated pages', async () => {
    const pdf = await PDFDocument.create();
    const rotations = [0, 90, 180, 270] as const;
    for (const rot of rotations) {
      const p = pdf.addPage([600, 800]);
      p.setRotation(degrees(rot));
    }
    const originalBytes = await pdf.save();

    const doc: LoadedPdfDocument = {
      fileName: 'rotated.pdf',
      fileSizeBytes: originalBytes.byteLength,
      originalBytes,
      pdfjsDoc: {} as PDFDocumentProxy,
      pages: rotations.map((rot, i) => ({
        id: `page-${i + 1}`,
        pageNumber: i + 1,
        widthPt: rot === 90 || rot === 270 ? 800 : 600,
        heightPt: rot === 90 || rot === 270 ? 600 : 800,
        rotation: rot,
      })),
      hasEdits: true,
      dispose: async () => {},
    };

    const normX = 0.2;
    const normY = 0.25;
    const fontSizePt = 20;

    const annotations: PageAnnotation[] = rotations.map((rot, idx) => ({
      id: `text-${rot}`,
      type: 'text',
      pageNumber: idx + 1,
      x: normX,
      y: normY,
      width: 0.35,
      text: `Rot-${rot}`,
      fontFamily: 'Helvetica',
      fontSizePt,
      color: '#2B2A6F',
      bold: true,
      italic: false,
    }));

    const exportedBytes = await exportPdfBytes(doc, annotations);

    const loadingTask = pdfjsLib.getDocument({ data: exportedBytes, useSystemFonts: false });
    const parsedDoc = await loadingTask.promise;
    try {
      for (let i = 0; i < rotations.length; i++) {
        const page = await parsedDoc.getPage(i + 1);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const item = content.items.find(
          (it): it is { str: string; transform: number[] } & typeof it =>
            'str' in it && it.str.includes(`Rot-${rotations[i]}`)
        );

        expect(item, `Missing text item on rotation ${rotations[i]}`).toBeDefined();

        const [vx, vy] = viewport.convertToViewportPoint(
          item!.transform[4],
          item!.transform[5]
        );
        const expectedVx = normX * viewport.width;
        const expectedVy = normY * viewport.height + fontSizePt * TEXT_BASELINE_OFFSET_FACTOR;

        expect(vx).toBeCloseTo(expectedVx, 1);
        expect(vy).toBeCloseTo(expectedVy, 1);

        const [vxEnd, vyEnd] = viewport.convertToViewportPoint(
          item!.transform[4] + item!.transform[0],
          item!.transform[5] + item!.transform[1]
        );
        expect(vxEnd - vx).toBeGreaterThan(0);
        expect(vyEnd - vy).toBeCloseTo(0, 1);
      }
    } finally {
      await loadingTask.destroy();
    }
  });

  it('embeds PNG signatures on rotated pages without throwing', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([600, 800]);
    page.setRotation(degrees(90));
    const originalBytes = await pdf.save();

    // Minimal valid 1x1 transparent PNG
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));

    const doc: LoadedPdfDocument = {
      fileName: 'sig-test.pdf',
      fileSizeBytes: originalBytes.byteLength,
      originalBytes,
      pdfjsDoc: {} as PDFDocumentProxy,
      pages: [{ id: 'page-1', pageNumber: 1, widthPt: 800, heightPt: 600, rotation: 90 }],
      hasEdits: true,
      dispose: async () => {},
    };

    const annotations: PageAnnotation[] = [
      {
        id: 'sig-1',
        type: 'signature',
        pageNumber: 1,
        x: 0.5,
        y: 0.6,
        width: 0.25,
        height: 0.1,
        imageDataUrl: `data:image/png;base64,${pngBase64}`,
        imageBytes: pngBytes,
        mimeType: 'image/png',
        aspectRatio: 2.5,
      },
    ];

    const exportedBytes = await exportPdfBytes(doc, annotations);
    expect(exportedBytes.byteLength).toBeGreaterThan(originalBytes.byteLength);
  });

  it('embeds Roboto, Open Sans, Lato, Poppins, Merriweather, and Caveat TTF fonts via @pdf-lib/fontkit', async () => {
    const fontCases: Array<{
      family: TextFontFamily;
      relPath: string;
      bold: boolean;
      italic: boolean;
    }> = [
      { family: 'Roboto', relPath: '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf', bold: false, italic: false },
      { family: 'Open Sans', relPath: '@expo-google-fonts/open-sans/700Bold/OpenSans_700Bold.ttf', bold: true, italic: false },
      { family: 'Lato', relPath: '@expo-google-fonts/lato/400Regular_Italic/Lato_400Regular_Italic.ttf', bold: false, italic: true },
      { family: 'Poppins', relPath: '@expo-google-fonts/poppins/700Bold_Italic/Poppins_700Bold_Italic.ttf', bold: true, italic: true },
      { family: 'Merriweather', relPath: '@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf', bold: false, italic: false },
      { family: 'Caveat', relPath: '@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf', bold: true, italic: false },
    ];

    for (const fc of fontCases) {
      const fullPath = path.resolve(process.cwd(), 'node_modules', fc.relPath);
      const bytes = new Uint8Array(fs.readFileSync(fullPath));
      seedFontBytesCache(fc.family, fc.bold, fc.italic, bytes);
    }

    const pdf = await PDFDocument.create();
    pdf.addPage([600, 800]);
    const originalBytes = await pdf.save();

    const doc: LoadedPdfDocument = {
      fileName: 'all-fonts.pdf',
      fileSizeBytes: originalBytes.byteLength,
      originalBytes,
      pdfjsDoc: {} as PDFDocumentProxy,
      pages: [{ id: 'page-1', pageNumber: 1, widthPt: 600, heightPt: 800, rotation: 0 }],
      hasEdits: true,
      dispose: async () => {},
    };

    const annotations: PageAnnotation[] = fontCases.map((fc, idx) => ({
      id: `f-${idx}`,
      type: 'text',
      pageNumber: 1,
      x: 0.1,
      y: 0.1 + idx * 0.12,
      width: 0.7,
      text: `Sample ${fc.family}`,
      fontFamily: fc.family,
      fontSizePt: 20,
      color: '#14132E',
      bold: fc.bold,
      italic: fc.italic,
    }));

    const exportedBytes = await exportPdfBytes(doc, annotations);
    const loadingTask = pdfjsLib.getDocument({ data: exportedBytes, useSystemFonts: false });
    const parsedDoc = await loadingTask.promise;
    try {
      const page = await parsedDoc.getPage(1);
      const content = await page.getTextContent();
      const fullText = content.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ');
      for (const fc of fontCases) {
        expect(fullText).toContain(`Sample ${fc.family}`);
      }
    } finally {
      await loadingTask.destroy();
    }
  });
});
