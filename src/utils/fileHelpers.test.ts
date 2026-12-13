import { describe, expect, it } from 'vitest';
import { buildOutputFileName, hasPdfHeader } from './fileHelpers';

describe('fileHelpers', () => {
  it('detects %PDF- header within the first 1024 bytes', () => {
    const valid = new TextEncoder().encode('%PDF-1.7\n...');
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...valid]);
    const invalid = new TextEncoder().encode('<html><body>Not a PDF</body></html>');

    expect(hasPdfHeader(valid)).toBe(true);
    expect(hasPdfHeader(withBom)).toBe(true);
    expect(hasPdfHeader(invalid)).toBe(false);
  });

  it('keeps original file name when unedited and appends -edited when edited', () => {
    expect(buildOutputFileName('contract.pdf', false)).toBe('contract.pdf');
    expect(buildOutputFileName('contract.pdf', true)).toBe('contract-edited.pdf');
  });
});
