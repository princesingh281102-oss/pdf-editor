import { describe, expect, it } from 'vitest';
import { validateLatinText } from './latinValidation';

describe('validateLatinText', () => {
  it('accepts English ASCII and common Western Latin characters', () => {
    const result = validateLatinText('Hello, café résumé — €100 & 25% (done)!');
    expect(result.valid).toBe(true);
    expect(result.unsupportedChars).toEqual([]);
    expect(result.message).toBeNull();
  });

  it('rejects emojis and non-Latin scripts with a clear message', () => {
    const result = validateLatinText('Invoice 📄 日本語');
    expect(result.valid).toBe(false);
    expect(result.unsupportedChars).toContain('📄');
    expect(result.unsupportedChars).toContain('日');
    expect(result.message).toMatch(/English and Western Latin characters only/i);
  });
});
