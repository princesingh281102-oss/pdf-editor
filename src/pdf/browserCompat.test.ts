import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyPdfjsError } from './loader';
import { classifyMuPdfLoadError, getMuPdfBrowserSupportError, loadMuPdf } from './mupdfTextEngine';
import { formatPdfRenderError } from './renderer';
import { readBlobAsArrayBuffer, settleAll, subscribeMediaQueryChange } from '../utils/browserCompat';

describe('Mobile browser compatibility & friendly errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('configures pdfjs-dist legacy main build and matching legacy worker locally', () => {
    const configSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pdf/pdfjsConfig.ts'),
      'utf8'
    );
    expect(configSource).toContain("pdfjs-dist/legacy/build/pdf.mjs");
    expect(configSource).toContain("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
    expect(configSource).not.toContain('cdn');
  });

  it('formats raw getOrInsertComputed and runtime render errors into clear user guidance', () => {
    const rawErr = new TypeError('this[#n].getOrInsertComputed is not a function');
    const msg = formatPdfRenderError(rawErr, 1);
    expect(msg).not.toContain('getOrInsertComputed');
    expect(msg).not.toContain('this[#n]');
    expect(msg).toContain('Page 1');
    expect(msg.toLowerCase()).toContain('browser');

    const loadErr = classifyPdfjsError(rawErr);
    expect(loadErr.message).not.toContain('getOrInsertComputed');
    expect(loadErr.message.toLowerCase()).toContain('browser');
  });

  it('formats OOM and invalid PDF render failures clearly', () => {
    expect(formatPdfRenderError(new RangeError('Out of memory'), 3)).toContain(
      'Not enough memory to display page 3'
    );
    expect(
      formatPdfRenderError({ name: 'InvalidPDFException', message: 'Invalid PDF structure' }, 2)
    ).toContain('Page 2 contains damaged or unsupported PDF data');
  });

  it('reports a clear compatibility message if WebAssembly or BigInt64Array is unavailable', async () => {
    vi.stubGlobal('BigInt64Array', undefined);
    const reason = getMuPdfBrowserSupportError();
    expect(reason).not.toBeNull();
    expect(reason).toContain('BigInt');
    expect(reason).toContain('view, add new text, sign, and download');

    await expect(loadMuPdf()).rejects.toThrow(/Edit existing text requires/i);

    const syntaxErr = classifyMuPdfLoadError(new SyntaxError('await is only valid in async functions'));
    expect(syntaxErr.message).toContain('Viewing, adding new text, signatures, and downloading still work');
  });

  it('settleAll and readBlobAsArrayBuffer handle fallbacks cleanly', async () => {
    await expect(
      settleAll([Promise.resolve(1), Promise.reject(new Error('ignored'))])
    ).resolves.toBeUndefined();

    const sample = new Blob([new Uint8Array([37, 80, 68, 70])]);
    const buf = await readBlobAsArrayBuffer(sample);
    expect(Array.from(new Uint8Array(buf))).toEqual([37, 80, 68, 70]);
  });

  it('subscribeMediaQueryChange supports legacy addListener/removeListener', () => {
    const addListener = vi.fn();
    const removeListener = vi.fn();
    const legacyMq = {
      matches: false,
      addListener,
      removeListener,
    } as unknown as MediaQueryList;

    const observed: boolean[] = [];
    const unsubscribe = subscribeMediaQueryChange(legacyMq, (m) => observed.push(m));
    expect(addListener).toHaveBeenCalledTimes(1);
    const registeredCb = addListener.mock.calls[0]?.[0] as
      | ((e: MediaQueryListEvent) => void)
      | undefined;
    registeredCb?.({ matches: true } as MediaQueryListEvent);
    expect(observed).toEqual([true]);

    unsubscribe();
    expect(removeListener).toHaveBeenCalledTimes(1);
  });
});
