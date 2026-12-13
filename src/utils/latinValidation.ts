// Windows-1252 (WinAnsi) special characters outside 0xA0-0xFF supported by pdf-lib StandardFonts.
const WIN_ANSI_EXTRAS = new Set<number>([
  0x20ac, // €
  0x201a, // ‚
  0x0192, // ƒ
  0x201e, // „
  0x2026, // …
  0x2020, // †
  0x2021, // ‡
  0x02c6, // ˆ
  0x2030, // ‰
  0x0160, // Š
  0x2039, // ‹
  0x0152, // Œ
  0x017d, // Ž
  0x2018, // ‘
  0x2019, // ’
  0x201c, // “
  0x201d, // ”
  0x2022, // •
  0x2013, // –
  0x2014, // —
  0x02dc, // ˜
  0x2122, // ™
  0x0161, // š
  0x203a, // ›
  0x0153, // œ
  0x017e, // ž
  0x0178, // Ÿ
]);

export interface LatinValidationResult {
  valid: boolean;
  unsupportedChars: string[];
  message: string | null;
}

export function isWinAnsiChar(char: string): boolean {
  const code = char.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WIN_ANSI_EXTRAS.has(code);
}

/**
 * Validates that text only contains English/Latin (WinAnsi) characters supported in V1 export.
 */
export function validateLatinText(text: string): LatinValidationResult {
  const unsupported = new Set<string>();
  for (const ch of text) {
    if (!isWinAnsiChar(ch)) {
      unsupported.add(ch);
    }
  }

  if (unsupported.size === 0) {
    return { valid: true, unsupportedChars: [], message: null };
  }

  const list = Array.from(unsupported);
  const preview = list.slice(0, 5).map((c) => `"${c}"`).join(', ');
  const extra = list.length > 5 ? ` (+${list.length - 5} more)` : '';

  return {
    valid: false,
    unsupportedChars: list,
    message: `English and Western Latin characters only in this version. Unsupported character${list.length > 1 ? 's' : ''}: ${preview}${extra}. Please remove or replace them before exporting.`,
  };
}
