/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { detectPageTextLinesWithMuPdf, getMuPdfWasmLoadMs } from './mupdfTextEngine';
import { exportPdfWithReport } from './exporter';
import { seedFontBytesCache } from './fonts';
import type { LoadedPdfDocument } from '../types/pdf';
import type { DetectedPdfLine, PdfTextEdit, TextFontFamily } from '../types/annotations';

const TEST_DIR =
  'C:/Users/pp/.gemini/antigravity/brain/a9eb94c5-239c-46c1-b679-c0d70714a64f/scratch/test-pdfs';
const OUT_DIR = path.join(TEST_DIR, 'results');

function seedAllCustomFonts() {
  const map: Array<[TextFontFamily, boolean, boolean, string]> = [
    ['Roboto', false, false, '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf'],
    ['Roboto', true, false, '@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf'],
    ['Roboto', false, true, '@expo-google-fonts/roboto/400Regular_Italic/Roboto_400Regular_Italic.ttf'],
    ['Roboto', true, true, '@expo-google-fonts/roboto/700Bold_Italic/Roboto_700Bold_Italic.ttf'],
    ['Open Sans', false, false, '@expo-google-fonts/open-sans/400Regular/OpenSans_400Regular.ttf'],
    ['Lato', false, false, '@expo-google-fonts/lato/400Regular/Lato_400Regular.ttf'],
    ['Poppins', false, false, '@expo-google-fonts/poppins/400Regular/Poppins_400Regular.ttf'],
    ['Merriweather', false, false, '@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf'],
    ['Merriweather', true, false, '@expo-google-fonts/merriweather/700Bold/Merriweather_700Bold.ttf'],
    ['Merriweather', false, true, '@expo-google-fonts/merriweather/400Regular_Italic/Merriweather_400Regular_Italic.ttf'],
    ['Merriweather', true, true, '@expo-google-fonts/merriweather/700Bold_Italic/Merriweather_700Bold_Italic.ttf'],
    ['Caveat', false, false, '@expo-google-fonts/caveat/400Regular/Caveat_400Regular.ttf'],
  ];
  for (const [family, bold, italic, rel] of map) {
    const p = path.resolve(process.cwd(), 'node_modules', rel);
    if (fs.existsSync(p)) {
      seedFontBytesCache(family, bold, italic, new Uint8Array(fs.readFileSync(p)));
    }
  }
}

interface PdfJsTextPiece {
  str: string;
  vx: number;
  vy: number;
}

async function extractPdfJsPiecesFromDoc(
  doc: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>,
  pageNum = 1
): Promise<PdfJsTextPiece[]> {
  const page = await doc.getPage(pageNum);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const out: PdfJsTextPiece[] = [];
  for (const item of tc.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const tx = pdfjsLib.Util.transform(vp.transform, item.transform);
    out.push({ str: item.str, vx: tx[4], vy: tx[5] });
  }
  return out;
}

async function inspectExportedPieces(bytes: Uint8Array, pageNum = 1): Promise<PdfJsTextPiece[]> {
  const task = pdfjsLib.getDocument({ data: bytes.slice(), useSystemFonts: false });
  const doc = await task.promise;
  try {
    return await extractPdfJsPiecesFromDoc(doc, pageNum);
  } finally {
    await task.destroy();
  }
}

function findPiecesAtSpot(
  pieces: PdfJsTextPiece[],
  target: DetectedPdfLine,
  visW: number,
  visH: number
): PdfJsTextPiece[] {
  const x0 = target.x * visW - 3;
  const x1 = (target.x + target.width) * visW + 4;
  const y0 = target.y * visH - 3;
  const y1 = (target.y + target.height) * visH + 4;
  return pieces.filter((p) => p.vx >= x0 && p.vx <= x1 && p.vy >= y0 && p.vy <= y1);
}

describe('MuPDF Spike on 6 Real PDFs', () => {
  it('tests MuPDF detection, redaction, and replace on all 6 real PDFs', async () => {
    if (!fs.existsSync(TEST_DIR)) return;
    fs.mkdirSync(OUT_DIR, { recursive: true });
    seedAllCustomFonts();

    const files = [
      { label: 'Word (Microsoft Word)', file: 'word365.pdf', findText: 'Lorem ipsum dolor' },
      { label: 'Word Resume Title', file: 'word-resume.pdf', findText: 'GAURAV CHANDAK' },
      { label: 'Word Resume Role', file: 'word-resume.pdf', findText: 'Software Development Engineer' },
      { label: 'Word Resume Bullet', file: 'word-resume.pdf', findText: 'O365 Groups Team' },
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
        const origPieces = await extractPdfJsPiecesFromDoc(pdfjsDoc, 1);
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

        // Verify zero overlapping click boxes on tightly spaced lines
        for (let i = 0; i < lines.length; i++) {
          for (let j = i + 1; j < lines.length; j++) {
            const a = lines[i];
            const b = lines[j];
            const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
            expect(
              ox > 0.0002 && oy > 0.0002,
              `Overlapping boxes on ${entry.file}: "${a.text}" vs "${b.text}"`
            ).toBe(false);
          }
        }

        const matchedLine = lines.find((l) => l.text.includes(entry.findText));
        expect(matchedLine, `Expected target "${entry.findText}" in ${entry.file}`).toBeDefined();
        const targetLine = matchedLine!;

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
        const delPieces = await inspectExportedPieces(delResult.bytes, 1);
        const leftoverAtSpot = findPiecesAtSpot(delPieces, targetLine, vp.width, vp.height);
        expect(leftoverAtSpot).toEqual([]);

        const otherPieces = origPieces.filter(
          (p) => findPiecesAtSpot([p], targetLine, vp.width, vp.height).length === 0
        );
        const missingNeighbors = otherPieces.filter(
          (orig) => !delPieces.some((dp) => dp.str === orig.str)
        );
        expect(missingNeighbors).toEqual([]);

        console.log(
          `DELETE (MuPDF): matchedQuads=${delResult.lineRemovalReports[0]?.matchedOperators} | piecesBefore=${origPieces.length} after=${delPieces.length} | leftoverAtSpot=${leftoverAtSpot.length} | missingNeighbors=${missingNeighbors.length}`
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
        const repPieces = await inspectExportedPieces(repResult.bytes, 1);
        const atSpotAfterReplace = findPiecesAtSpot(repPieces, targetLine, vp.width, vp.height);
        expect(atSpotAfterReplace.map((p) => p.str).join(' ')).toContain(replacement);

        console.log(
          `REPLACE (MuPDF): matchedQuads=${repResult.lineRemovalReports[0]?.matchedOperators} | textAtSpotAfterReplace=${JSON.stringify(atSpotAfterReplace.map((p) => p.str).join(' '))}`
        );
      } finally {
        await task.destroy();
      }
    }
  }, 60000);

  it('preserves bullets and exports common symbols ● • – — € © on bulleted resume lines', async () => {
    const resumePath = path.join(TEST_DIR, 'word-resume.pdf');
    if (!fs.existsSync(resumePath)) return;
    fs.mkdirSync(OUT_DIR, { recursive: true });
    seedAllCustomFonts();

    const originalBytes = new Uint8Array(fs.readFileSync(resumePath));
    const lines = await detectPageTextLinesWithMuPdf(originalBytes, 1);
    const bulletLine = lines.find((l) => l.text.includes('Worked on creating'));
    expect(bulletLine).toBeDefined();
    expect(bulletLine!.text.startsWith('● ')).toBe(true);
    expect(bulletLine!.leadingBullet?.char).toBe('●');
    expect(bulletLine!.fontSizePt).toBe(12);

    const roleLine = lines.find((l) => l.text.includes('Software Development Engineer'));
    expect(roleLine).toBeDefined();

    const deleteBulletLine = lines.find((l) => l.text.includes('Had complete ownership'));
    expect(deleteBulletLine).toBeDefined();

    const task = pdfjsLib.getDocument({ data: originalBytes.slice(), useSystemFonts: false });
    const pdfjsDoc = await task.promise;
    try {
      const page = await pdfjsDoc.getPage(1);
      const vp = page.getViewport({ scale: 1 });
      const loadedDoc: LoadedPdfDocument = {
        fileName: 'word-resume.pdf',
        fileSizeBytes: originalBytes.byteLength,
        originalBytes,
        pdfjsDoc: pdfjsDoc as never,
        pages: [{ id: 'page-1', pageNumber: 1, widthPt: vp.width, heightPt: vp.height, rotation: 0 }],
        hasEdits: true,
        dispose: async () => {},
      };

      const edits: PdfTextEdit[] = [
        // User omitted bullet while replacing text -> bullet must be preserved
        {
          id: 'rep-bullet',
          pageNumber: 1,
          lineId: bulletLine!.id,
          originalLine: bulletLine!,
          action: 'replace',
          replacementText: 'Led architecture – €120K — © 2026',
        },
        // Non-bulleted line edited to contain all 6 common symbols
        {
          id: 'rep-symbols',
          pageNumber: 1,
          lineId: roleLine!.id,
          originalLine: roleLine!,
          action: 'replace',
          replacementText: 'Principal Lead ● • – — € ©',
        },
        // Deleting a bulleted line must remove both bullet and body
        {
          id: 'del-bullet',
          pageNumber: 1,
          lineId: deleteBulletLine!.id,
          originalLine: deleteBulletLine!,
          action: 'delete',
          replacementText: '',
        },
      ];

      const { bytes } = await exportPdfWithReport(loadedDoc, [], edits);
      fs.writeFileSync(path.join(OUT_DIR, 'mupdf-resume-bullets-symbols.pdf'), bytes);

      const outPieces = await inspectExportedPieces(bytes, 1);

      // 1. Bullet line kept its original PDF bullet AND drew the replaced body with symbols
      const atBulletSpot = findPiecesAtSpot(outPieces, bulletLine!, vp.width, vp.height);
      const bulletSpotText = atBulletSpot.map((p) => p.str).join(' ');
      expect(bulletSpotText).toContain('●');
      expect(bulletSpotText).toContain('Led architecture');
      expect(bulletSpotText).toContain('€120K');
      expect(bulletSpotText).toContain('©');
      expect(bulletSpotText).not.toContain('Worked on creating');

      // 2. Symbols line exported cleanly with all 6 symbols
      const atRoleSpot = findPiecesAtSpot(outPieces, roleLine!, vp.width, vp.height);
      const roleSpotText = atRoleSpot.map((p) => p.str).join(' ');
      for (const sym of ['●', '•', '–', '—', '€', '©']) {
        expect(roleSpotText).toContain(sym);
      }

      // 3. Deleted bullet line removed both bullet and body
      const atDeletedSpot = findPiecesAtSpot(outPieces, deleteBulletLine!, vp.width, vp.height);
      expect(atDeletedSpot).toEqual([]);
    } finally {
      await task.destroy();
    }
  }, 30000);
});
