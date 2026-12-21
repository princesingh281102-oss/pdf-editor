import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
} from 'pdf-lib';
import type { PdfTextEdit } from '../types/annotations';
import {
  getVisualPageSize,
  normalizePageRotation,
  pdfPointToVisualPoint,
  type PdfBox,
  type PageRotation,
} from './coordinates';

type Matrix6 = [number, number, number, number, number, number];

const IDENTITY_MATRIX: Matrix6 = [1, 0, 0, 1, 0, 0];

/**
 * Row-vector affine matrix multiplication: v * m1 * m2
 */
export function mulRowMatrix(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ];
}

function bytesToLatin1(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return chunks.join('');
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

type TokenKind =
  | 'string'
  | 'hex'
  | 'name'
  | 'number'
  | 'array-start'
  | 'array-end'
  | 'dict-start'
  | 'dict-end'
  | 'word'
  | 'inline-image';

interface Token {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
}

function isWhitespace(ch: number): boolean {
  return ch === 0x00 || ch === 0x09 || ch === 0x0a || ch === 0x0c || ch === 0x0d || ch === 0x20;
}

function isDelimiter(ch: number): boolean {
  return (
    ch === 0x28 || // (
    ch === 0x29 || // )
    ch === 0x3c || // <
    ch === 0x3e || // >
    ch === 0x5b || // [
    ch === 0x5d || // ]
    ch === 0x7b || // {
    ch === 0x7d || // }
    ch === 0x2f || // /
    ch === 0x25 // %
  );
}

export function tokenizeContentStream(src: string): Token[] {
  const tokens: Token[] = [];
  const len = src.length;
  let i = 0;

  while (i < len) {
    const ch = src.charCodeAt(i);

    if (isWhitespace(ch)) {
      i++;
      continue;
    }

    // Comment
    if (ch === 0x25) {
      while (i < len && src.charCodeAt(i) !== 0x0a && src.charCodeAt(i) !== 0x0d) {
        i++;
      }
      continue;
    }

    // Literal string (...)
    if (ch === 0x28) {
      const start = i;
      let depth = 1;
      i++;
      while (i < len && depth > 0) {
        const c = src.charCodeAt(i);
        if (c === 0x5c) {
          i += 2;
          continue;
        }
        if (c === 0x28) depth++;
        else if (c === 0x29) depth--;
        i++;
      }
      tokens.push({ kind: 'string', value: src.slice(start, i), start, end: i });
      continue;
    }

    // << or <hex>
    if (ch === 0x3c) {
      if (i + 1 < len && src.charCodeAt(i + 1) === 0x3c) {
        tokens.push({ kind: 'dict-start', value: '<<', start: i, end: i + 2 });
        i += 2;
        continue;
      }
      const start = i;
      i++;
      while (i < len && src.charCodeAt(i) !== 0x3e) {
        i++;
      }
      if (i < len) i++;
      tokens.push({ kind: 'hex', value: src.slice(start, i), start, end: i });
      continue;
    }

    // >>
    if (ch === 0x3e) {
      if (i + 1 < len && src.charCodeAt(i + 1) === 0x3e) {
        tokens.push({ kind: 'dict-end', value: '>>', start: i, end: i + 2 });
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    // [ or ]
    if (ch === 0x5b) {
      tokens.push({ kind: 'array-start', value: '[', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === 0x5d) {
      tokens.push({ kind: 'array-end', value: ']', start: i, end: i + 1 });
      i++;
      continue;
    }

    // Name /...
    if (ch === 0x2f) {
      const start = i;
      i++;
      while (i < len) {
        const c = src.charCodeAt(i);
        if (isWhitespace(c) || isDelimiter(c)) break;
        i++;
      }
      tokens.push({ kind: 'name', value: src.slice(start, i), start, end: i });
      continue;
    }

    // Regular token (number or operator keyword)
    const start = i;
    while (i < len) {
      const c = src.charCodeAt(i);
      if (isWhitespace(c) || isDelimiter(c)) break;
      i++;
    }
    const word = src.slice(start, i);

    if (word === 'BI') {
      // Skip inline image binary block safely up to EI
      let j = i;
      while (j < len) {
        if (
          src[j] === 'I' &&
          src[j + 1] === 'D' &&
          (j === 0 || isWhitespace(src.charCodeAt(j - 1))) &&
          j + 2 < len &&
          isWhitespace(src.charCodeAt(j + 2))
        ) {
          j += 3;
          break;
        }
        j++;
      }
      while (j < len) {
        if (
          src[j] === 'E' &&
          src[j + 1] === 'I' &&
          (j === 0 || isWhitespace(src.charCodeAt(j - 1))) &&
          (j + 2 >= len || isWhitespace(src.charCodeAt(j + 2)) || isDelimiter(src.charCodeAt(j + 2)))
        ) {
          j += 2;
          break;
        }
        j++;
      }
      tokens.push({ kind: 'inline-image', value: src.slice(start, j), start, end: j });
      i = j;
      continue;
    }

    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
      tokens.push({ kind: 'number', value: word, start, end: i });
    } else {
      tokens.push({ kind: 'word', value: word, start, end: i });
    }
  }

  return tokens;
}

interface TextOpMatch {
  start: number;
  end: number;
  replacement: string;
  editId: string;
}

export interface LineRemovalReport {
  editId: string;
  lineText: string;
  matchedOperators: number;
  location: 'page-stream' | 'form-xobject' | 'not-found';
  note?: string;
}

interface StreamWalkContext {
  pdfDoc: PDFDocument;
  cropBox: PdfBox;
  rotation: PageRotation;
  visW: number;
  visH: number;
  edits: PdfTextEdit[];
  matchedCounts: Map<string, number>;
  locations: Map<string, 'page-stream' | 'form-xobject'>;
  notes: Map<string, string>;
}

function decodePdfStreamToLatin1(stream: PDFStream): string {
  if (stream instanceof PDFRawStream) {
    const decoded = decodePDFRawStream(stream).decode();
    return bytesToLatin1(decoded);
  }
  const contents = (stream as unknown as { getContents?: () => Uint8Array }).getContents?.();
  return contents ? bytesToLatin1(contents) : '';
}

function matchesAnyEdit(
  vx: number,
  vy: number,
  edits: PdfTextEdit[],
  visW: number
): PdfTextEdit | null {
  for (const edit of edits) {
    const line = edit.originalLine;
    const tolY = Math.max(3.5, line.fontSizePt * 0.45);
    const minX = line.x * visW - 4;
    const maxX = (line.x + line.width) * visW + 4;
    if (Math.abs(vy - line.baselineVy) <= tolY && vx >= minX && vx <= maxX) {
      return edit;
    }
  }
  return null;
}

function getArrayNumbers(arr: PDFArray): number[] {
  const nums: number[] = [];
  for (let i = 0; i < arr.size(); i++) {
    const item = arr.get(i);
    if (item instanceof PDFNumber) nums.push(item.asNumber());
  }
  return nums;
}

type StackOperand =
  | { kind: 'token'; token: Token }
  | { kind: 'array'; start: number; end: number; tokens: Token[] };

function processStream(
  src: string,
  resources: PDFDict | undefined,
  initialCtm: Matrix6,
  inFormXObject: boolean,
  depth: number,
  ctx: StreamWalkContext,
  rewrittenXObjects: Map<PDFRef, PDFStream>
): { rewrittenSrc: string; modified: boolean } {
  const tokens = tokenizeContentStream(src);
  const editsToApply: TextOpMatch[] = [];

  const stack: Array<{ ctm: Matrix6 }> = [];
  let ctm: Matrix6 = [...initialCtm];
  let tm: Matrix6 = [...IDENTITY_MATRIX];
  let tlm: Matrix6 = [...IDENTITY_MATRIX];
  let tl = 0;
  let inText = false;

  const operandStack: StackOperand[] = [];
  let arrayDepth = 0;
  let dictDepth = 0;
  let currentArrayStart = 0;
  let currentArrayTokens: Token[] = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];

    if (tok.kind === 'dict-start') {
      dictDepth++;
      continue;
    }
    if (tok.kind === 'dict-end') {
      dictDepth = Math.max(0, dictDepth - 1);
      continue;
    }
    if (dictDepth > 0) continue;

    if (tok.kind === 'array-start') {
      if (arrayDepth === 0) {
        currentArrayStart = tok.start;
        currentArrayTokens = [];
      }
      arrayDepth++;
      continue;
    }
    if (tok.kind === 'array-end') {
      arrayDepth = Math.max(0, arrayDepth - 1);
      if (arrayDepth === 0) {
        operandStack.push({
          kind: 'array',
          start: currentArrayStart,
          end: tok.end,
          tokens: currentArrayTokens,
        });
      }
      continue;
    }
    if (arrayDepth > 0) {
      currentArrayTokens.push(tok);
      continue;
    }

    if (tok.kind === 'inline-image') {
      operandStack.length = 0;
      continue;
    }

    if (tok.kind !== 'word') {
      operandStack.push({ kind: 'token', token: tok });
      continue;
    }

    const op = tok.value;

    switch (op) {
      case 'q': {
        stack.push({ ctm: [...ctm] });
        break;
      }
      case 'Q': {
        const popped = stack.pop();
        if (popped) ctm = popped.ctm;
        break;
      }
      case 'cm': {
        if (operandStack.length >= 6) {
          const nums = operandStack.slice(-6).map((o) =>
            o.kind === 'token' ? Number(o.token.value) : 0
          );
          if (nums.every((n) => Number.isFinite(n))) {
            ctm = mulRowMatrix(nums as Matrix6, ctm);
          }
        }
        break;
      }
      case 'BT': {
        inText = true;
        tm = [...IDENTITY_MATRIX];
        tlm = [...IDENTITY_MATRIX];
        break;
      }
      case 'ET': {
        inText = false;
        break;
      }
      case 'Tm': {
        if (operandStack.length >= 6) {
          const nums = operandStack.slice(-6).map((o) =>
            o.kind === 'token' ? Number(o.token.value) : 0
          );
          if (nums.every((n) => Number.isFinite(n))) {
            tm = nums as Matrix6;
            tlm = [...tm];
          }
        }
        break;
      }
      case 'Td':
      case 'TD': {
        if (operandStack.length >= 2) {
          const tx = operandStack[operandStack.length - 2];
          const ty = operandStack[operandStack.length - 1];
          const nx = tx.kind === 'token' ? Number(tx.token.value) : 0;
          const ny = ty.kind === 'token' ? Number(ty.token.value) : 0;
          if (Number.isFinite(nx) && Number.isFinite(ny)) {
            if (op === 'TD') tl = -ny;
            tlm = mulRowMatrix([1, 0, 0, 1, nx, ny], tlm);
            tm = [...tlm];
          }
        }
        break;
      }
      case 'T*': {
        tlm = mulRowMatrix([1, 0, 0, 1, 0, -tl], tlm);
        tm = [...tlm];
        break;
      }
      case 'TL': {
        const last = operandStack[operandStack.length - 1];
        if (last?.kind === 'token') {
          const v = Number(last.token.value);
          if (Number.isFinite(v)) tl = v;
        }
        break;
      }
      case 'Tj':
      case 'TJ':
      case "'":
      case '"': {
        if (!inText) break;

        if (op === "'" || op === '"') {
          tlm = mulRowMatrix([1, 0, 0, 1, 0, -tl], tlm);
          tm = [...tlm];
        }

        const total = mulRowMatrix(tm, ctm);
        const { vx, vy } = pdfPointToVisualPoint(
          ctx.cropBox,
          ctx.rotation,
          total[4],
          total[5]
        );

        const matched = matchesAnyEdit(vx, vy, ctx.edits, ctx.visW);
        if (matched) {
          const neededOperands = op === '"' ? 3 : 1;
          const firstOp = operandStack[operandStack.length - neededOperands];
          if (firstOp) {
            const start =
              firstOp.kind === 'token' ? firstOp.token.start : firstOp.start;
            const end = tok.end;
            const replacement = op === "'" || op === '"' ? 'T*' : '';
            editsToApply.push({ start, end, replacement, editId: matched.id });
            ctx.matchedCounts.set(
              matched.id,
              (ctx.matchedCounts.get(matched.id) ?? 0) + 1
            );
            ctx.locations.set(
              matched.id,
              inFormXObject ? 'form-xobject' : 'page-stream'
            );
          }
        }
        break;
      }
      case 'Do': {
        if (depth < 4 && resources) {
          const nameOp = operandStack[operandStack.length - 1];
          if (nameOp?.kind === 'token' && nameOp.token.kind === 'name') {
            const xobjDict = resources.lookup(PDFName.of('XObject'));
            if (xobjDict instanceof PDFDict) {
              const rawName = nameOp.token.value.slice(1);
              const refOrStream = xobjDict.get(PDFName.of(rawName));
              const resolved = xobjDict.lookup(PDFName.of(rawName));
              if (resolved instanceof PDFStream) {
                const subtype = resolved.dict.lookup(PDFName.of('Subtype'));
                if (subtype instanceof PDFName && subtype.asString() === '/Form') {
                  const formMatrixVal = resolved.dict.lookup(PDFName.of('Matrix'));
                  let formMatrix: Matrix6 = [...IDENTITY_MATRIX];
                  if (formMatrixVal instanceof PDFArray && formMatrixVal.size() === 6) {
                    const nums = getArrayNumbers(formMatrixVal);
                    if (nums.length === 6) formMatrix = nums as Matrix6;
                  }
                  const formRes = resolved.dict.lookup(PDFName.of('Resources'));
                  const formSrc = decodePdfStreamToLatin1(resolved);
                  const subRes = processStream(
                    formSrc,
                    formRes instanceof PDFDict ? formRes : resources,
                    mulRowMatrix(formMatrix, ctm),
                    true,
                    depth + 1,
                    ctx,
                    rewrittenXObjects
                  );
                  if (subRes.modified && refOrStream instanceof PDFRef) {
                    const newStream = ctx.pdfDoc.context.flateStream(
                      latin1ToBytes(subRes.rewrittenSrc),
                      {
                        Type: PDFName.of('XObject'),
                        Subtype: PDFName.of('Form'),
                        BBox: resolved.dict.get(PDFName.of('BBox')),
                        ...(resolved.dict.get(PDFName.of('Matrix'))
                          ? { Matrix: resolved.dict.get(PDFName.of('Matrix')) }
                          : {}),
                        ...(resolved.dict.get(PDFName.of('Resources'))
                          ? { Resources: resolved.dict.get(PDFName.of('Resources')) }
                          : {}),
                      }
                    );
                    rewrittenXObjects.set(refOrStream, newStream);
                  }
                }
              }
            }
          }
        }
        break;
      }
      default:
        break;
    }

    operandStack.length = 0;
  }

  if (editsToApply.length === 0) {
    return { rewrittenSrc: src, modified: false };
  }

  // Apply replacements from end to start so character offsets stay valid
  editsToApply.sort((a, b) => b.start - a.start);
  let out = src;
  for (const patch of editsToApply) {
    out = out.slice(0, patch.start) + patch.replacement + out.slice(patch.end);
  }

  return { rewrittenSrc: out, modified: true };
}

export function rewritePageContentForTextEdits(
  pdfDoc: PDFDocument,
  pageIndex: number,
  edits: PdfTextEdit[]
): LineRemovalReport[] {
  const page = pdfDoc.getPages()[pageIndex];
  if (!page || edits.length === 0) return [];

  const cropBox = page.getCropBox();
  const rotation = normalizePageRotation(page.getRotation().angle);
  const visSize = getVisualPageSize(cropBox, rotation);

  const contentsVal = page.node.Contents();
  if (!contentsVal) {
    return edits.map((e) => ({
      editId: e.id,
      lineText: e.originalLine.text,
      matchedOperators: 0,
      location: 'not-found',
      note: 'Page has no content stream.',
    }));
  }

  const streamChunks: string[] = [];
  if (contentsVal instanceof PDFStream) {
    streamChunks.push(decodePdfStreamToLatin1(contentsVal));
  } else if (contentsVal instanceof PDFArray) {
    for (let i = 0; i < contentsVal.size(); i++) {
      const item = contentsVal.lookup(i);
      if (item instanceof PDFStream) {
        streamChunks.push(decodePdfStreamToLatin1(item));
      }
    }
  }

  const combinedSrc = streamChunks.join('\n');
  const resources = page.node.Resources();
  const matchedCounts = new Map<string, number>();
  const locations = new Map<string, 'page-stream' | 'form-xobject'>();
  const notes = new Map<string, string>();
  const rewrittenXObjects = new Map<PDFRef, PDFStream>();

  const result = processStream(
    combinedSrc,
    resources instanceof PDFDict ? resources : undefined,
    [...IDENTITY_MATRIX],
    false,
    0,
    {
      pdfDoc,
      cropBox,
      rotation,
      visW: visSize.width,
      visH: visSize.height,
      edits,
      matchedCounts,
      locations,
      notes,
    },
    rewrittenXObjects
  );

  if (result.modified) {
    const newStream = pdfDoc.context.flateStream(latin1ToBytes(result.rewrittenSrc));
    const newRef = pdfDoc.context.register(newStream);
    page.node.set(PDFName.of('Contents'), newRef);
  }

  for (const [ref, stream] of rewrittenXObjects) {
    pdfDoc.context.assign(ref, stream);
  }

  return edits.map((e) => {
    const count = matchedCounts.get(e.id) ?? 0;
    return {
      editId: e.id,
      lineText: e.originalLine.text,
      matchedOperators: count,
      location: count > 0 ? (locations.get(e.id) ?? 'page-stream') : 'not-found',
      note:
        count === 0
          ? 'Could not match text operator coordinates in content stream.'
          : notes.get(e.id),
    };
  });
}
