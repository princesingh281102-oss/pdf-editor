/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { detectPageTextLines } from './textLineDetector';
import { detectPageTextLinesWithMuPdf, getMuPdfWasmLoadMs } from './mupdfTextEngine';
import { exportPdfWithReport } from './exporter';
import { seedFontBytesCache } from './fonts';
import type { LoadedPdfDocument } from '../types/pdf';
import type { DetectedPdfLine, PdfTextEdit, TextFontFamily } from '../types/annotations';

const TEST_DIR =
  'C:/Users/pp/.gemini/antigravity/brain/a9eb94c5-239c-46c1-b679-c0d70714a64f/scratch/test-pdfs';
const OUT_DIR = path.join(TEST_DIR, 'results');

function seedAllCustomFonts() {
  const map: Array<[TextFontFamily, string]> = [
    ['Roboto', '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf'],
    ['Open Sans', '@expo-google-fonts/open-sans/400Regular/OpenSans_400Regular.ttf'],
    ['Lato', '@expo-google-fonts/lato/400Regular/Lato_400Regular.ttf'],
    ['Poppins', '@expo-google-fonts/poppins/400Regular/Poppins_400Regular.ttf'],
    ['Merriweather', '@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf'],
    ['Caveat', '@expo-google-fonts/caveat/400Regular/Caveat_400Regular.ttf'],
  ];
  for (const [family, rel] of map) {
    const p = path.resolve(process.cwd(), 'node_modules', rel);
    if (fs.existsSync(p)) {
      seedFontBytesCache(family, false, false, new Uint8Array(fs.readFileSync(p)));
    }
  }
}

async function inspectExportedLines(bytes: Uint8Array, pageNum = 1): Promise<DetectedPdfLine[]> {
  const task = pdfjsLib.getDocument({ data: bytes.slice(), useSystemFonts: false });
  const doc = await task.promise;
  try {
    return await detectPageTextLines(doc as never, pageNum);
  } finally {
    await task.destroy();
  }
}

function findAtSameSpot(
  lines: DetectedPdfLine[],
  target: DetectedPdfLine
): DetectedPdfLine | undefined {
  return lines.find(
    (l) =>
      Math.abs(l.baselineVy - target.baselineVy) <= Math.max(4, target.fontSizePt * 0.45) &&
      Math.abs(l.baselineVx - target.baselineVx) <= 20
  );
}

describe('MuPDF Spike on 6 Real PDFs', () => {
  it('tests MuPDF detection, redaction, and replace on all 6 real PDFs', async () => {
    if (!fs.existsSync(TEST_DIR)) return;
    fs.mkdirSync(OUT_DIR, { recursive: true });
    seedAllCustomFonts();

    const files = [
      { label: 'Word (Microsoft Word)', file: 'word365.pdf', findText: 'Lorem ipsum dolor' },
      { label: 'Word Table Cell', file: 'word365.pdf', findText: 'Alouette' },
      { label: 'Word Table Header (White Bold)', file: 'word365.pdf', findText: 'En-t' },
      { label: 'Google Docs', file: 'google-docs.pdf', findText: 'Beautiful is better than ugly.' },
      { label: 'Google Docs Mixed Italic', file: 'google-docs.pdf', findText: 'Although never is often' },
      { label: 'Chrome Save as PDF', file: 'chrome-print.pdf', findText: 'This is a sample document printed from Chrome.' },
      { label: 'Chrome Colored Heading', file: 'chrome-print.pdf', findText: 'Quarterly Report Summary' },
      { label: 'Chrome Colored Budget', file: 'chrome-print.pdf', findText: 'Total budget approved' },
      { label: 'LibreOffice Writer', file: 'libreoffice-writer.pdf', findText: 'Lorem ipsum dolor sit amet' },
      { label: 'Government Form (IRS W-9 Header)', file: 'gov-irs-w9.pdf', findText: 'Request for Taxpayer' },
      { label: 'Government Form (IRS W-9 Body)', file: 'gov-irs-w9.pdf', findText: 'Enter your TIN in the appropriate box' },
      { label: 'Government Form (IRS W-9 Mixed)', file: 'gov-irs-w9.pdf', findText: 'Note:' },
      { label: 'Government Form (IRS W-9 Rotated)', file: 'gov-irs-w9.pdf', findText: 'Print or type' },
      { label: 'Scanned PDF (Lexmark)', file: 'scanned.pdf', findText: '' },
    ];

    for (const entry of files) {
      const filePath = path.join(TEST_DIR, entry.file);
      const originalBytes = new Uint8Array(fs.readFileSync(filePath));
      const task = pdfjsLib.getDocument({
        data: originalBytes.slice(),
        useSystemFonts: false,
      });
      const pdfjsDoc = await task.promise;
      const meta = await pdfjsDoc.getMetadata().catch(() => ({ info: {} }));

      try {
        const tDetect0 = performance.now();
        const lines = await detectPageTextLinesWithMuPdf(originalBytes, 1);
        const detectMs = performance.now() - tDetect0;
        const pdfjsOrigLines = await detectPageTextLines(pdfjsDoc as never, 1);
        console.log(`\n==================== ${entry.label} (${entry.file}) ====================`);
        console.log(
          `Metadata -> Creator: ${(meta.info as Record<string, unknown>)?.Creator ?? 'n/a'} | Producer: ${(meta.info as Record<string, unknown>)?.Producer ?? 'n/a'}`
        );
        console.log(
          `Detected lines on Page 1: ${lines.length} (MuPDF wasmLoadMs=${getMuPdfWasmLoadMs()?.toFixed(1) ?? 'n/a'}, detectMs=${detectMs.toFixed(1)})`
        );

        if (lines.length === 0) {
          console.log('RESULT: FAIL / UNEDITABLE — 0 text lines detected (image-only scanned PDF).');
          continue;
        }

        const matchedLine = lines.find((l) => l.text.includes(entry.findText));
        if (!matchedLine) {
          console.log(
            `FAIL TO FIND TARGET "${entry.findText}"! Sample lines:`,
            lines.slice(0, 10).map((l) => l.text)
          );
          continue;
        }
        const targetLine = matchedLine;

        console.log(
          `Target [${targetLine.id}]: "${targetLine.text}" | vx=${targetLine.baselineVx.toFixed(1)} vy=${targetLine.baselineVy.toFixed(1)} angle=${targetLine.angleDeg ?? 0}deg matchedFont=${targetLine.fontFamily} bold=${targetLine.bold} italic=${targetLine.italic} size=${targetLine.fontSizePt}pt color=${targetLine.color} | detected="${targetLine.detectedFontName}"`
        );

        const page = await pdfjsDoc.getPage(1);
        const vp = page.getViewport({ scale: 1 });
        const loadedDoc: LoadedPdfDocument = {
          fileName: entry.file,
          fileSizeBytes: originalBytes.byteLength,
          originalBytes,
          pdfjsDoc: pdfjsDoc as never,
          pages: [
            {
              id: 'page-1',
              pageNumber: 1,
              widthPt: vp.width,
              heightPt: vp.height,
              rotation: 0,
            },
          ],
          hasEdits: true,
          dispose: async () => {},
        };

        // 1. Test DELETE
        const deleteEdit: PdfTextEdit = {
          id: `del-${targetLine.id}`,
          pageNumber: 1,
          lineId: targetLine.id,
          originalLine: targetLine,
          action: 'delete',
          replacementText: '',
        };
        const delResult = await exportPdfWithReport(loadedDoc, [], [deleteEdit]);
        const slug = entry.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        fs.writeFileSync(path.join(OUT_DIR, `mupdf-deleted-${slug}.pdf`), delResult.bytes);
        const delLines = await inspectExportedLines(delResult.bytes, 1);
        const leftoverAtSpot = findAtSameSpot(delLines, targetLine);

        const otherPdfJsLines = pdfjsOrigLines.filter(
          (l) => !findAtSameSpot([l], targetLine)
        );
        const missingNeighbors = otherPdfJsLines.filter(
          (orig) => !delLines.some((dl) => dl.text === orig.text)
        );

        console.log(
          `DELETE (MuPDF): matchedQuads=${delResult.lineRemovalReports[0]?.matchedOperators} | pdfjsLinesBefore=${pdfjsOrigLines.length} after=${delLines.length} | leftoverAtSpot=${leftoverAtSpot ? JSON.stringify(leftoverAtSpot.text) : 'NONE'} | missingNeighbors=${missingNeighbors.length}`,
          missingNeighbors.length > 0 ? missingNeighbors.map((m) => m.text).slice(0, 3) : ''
        );

        // 2. Test REPLACE
        const replacement = 'REPLACED_LINE_CHECK';
        const replaceEdit: PdfTextEdit = {
          id: `rep-${targetLine.id}`,
          pageNumber: 1,
          lineId: targetLine.id,
          originalLine: targetLine,
          action: 'replace',
          replacementText: replacement,
        };
        const repResult = await exportPdfWithReport(loadedDoc, [], [replaceEdit]);
        fs.writeFileSync(path.join(OUT_DIR, `mupdf-replaced-${slug}.pdf`), repResult.bytes);
        const repLines = await inspectExportedLines(repResult.bytes, 1);
        const atSpotAfterReplace = findAtSameSpot(repLines, targetLine);
        const stillContainsTargetExact = repLines.some(
          (l) =>
            l.text.includes(targetLine.text) &&
            !pdfjsOrigLines.some((o) => o.text === l.text && !findAtSameSpot([o], targetLine))
        );

        console.log(
          `REPLACE (MuPDF): matchedQuads=${repResult.lineRemovalReports[0]?.matchedOperators} | textAtSpotAfterReplace=${atSpotAfterReplace ? JSON.stringify(atSpotAfterReplace.text) : 'NONE'} | stillContainsEditedTarget=${stillContainsTargetExact} | replacedColor=${atSpotAfterReplace?.color ?? 'n/a'} replacedSize=${atSpotAfterReplace?.fontSizePt ?? 'n/a'}pt`
        );
      } finally {
        await task.destroy();
      }
    }
  }, 60000);
});
