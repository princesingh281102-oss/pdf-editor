import { describe, expect, it } from 'vitest';
import {
  preserveLeadingBullet,
  validateEditableText,
  validateLatinText,
} from './latinValidation';

describe('validateLatinText & validateEditableText', () => {
  it('accepts English ASCII, accented Latin, and common symbols ● • – — € ©', () => {
    const result = validateLatinText('● Bullet • item – range — €100 © 2026 café!');
    expect(result.valid).toBe(true);
    expect(result.unsupportedChars).toEqual([]);
    expect(result.message).toBeNull();
  });

  it('rejects truly undrawable characters and names each one clearly', () => {
    const result = validateEditableText('Invoice 📄 日本語');
    expect(result.valid).toBe(false);
    expect(result.unsupportedChars).toEqual(['📄', '日', '本', '語']);
    expect(result.message).toContain('"📄"');
    expect(result.message).toContain('"日"');
  });

  it('allows any character supported by the PDF own font via pdfSupportedChars', () => {
    const res = validateEditableText('★ Highlighted goal', {
      fontFamily: 'Helvetica',
      pdfSupportedChars: '★',
    });
    expect(res.valid).toBe(true);
  });

  it('preserves a leading bullet when editing a bulleted line', () => {
    const line = {
      text: '● Worked on group cards',
      leadingBullet: {
        char: '●',
        quad: [0, 0, 1, 0, 0, 1, 1, 1] as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ],
        bodyQuad: [1, 0, 2, 0, 1, 1, 2, 1] as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ],
        bodyX: 0.08,
        bodyBaselineVx: 48,
        bodyBaselineVy: 150,
      },
    };
    expect(preserveLeadingBullet(line, 'Led architecture improvements')).toBe(
      '● Led architecture improvements'
    );
    expect(preserveLeadingBullet(line, '● Already has bullet')).toBe('● Already has bullet');
    expect(preserveLeadingBullet(line, '• Changed to small bullet')).toBe(
      '• Changed to small bullet'
    );
  });
});
