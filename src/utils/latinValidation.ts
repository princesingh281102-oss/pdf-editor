import {
  getCachedFontCodePoints,
  getFallbackTrueTypeFamily,
  getFontMeta,
} from '../pdf/fonts';
import type { DetectedPdfLine, TextFontFamily } from '../types/annotations';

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

// Extended symbols verified present in bundled replacement TTFs (Roboto / Merriweather).
const REPLACEMENT_CORE_SYMBOLS = new Set<number>([
  0x25cf, // ● Black Circle bullet
  0x2022, // • Bullet
  0x2013, // – En dash
  0x2014, // — Em dash
  0x20ac, // € Euro
  0x00a9, // © Copyright
  0x00ae, // ® Registered
  0x2122, // ™ Trademark
]);

export const LEADING_BULLET_REGEX = /^([●•▪◦‣⁃∙])\s*/;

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

export function isWinAnsiText(text: string): boolean {
  for (const ch of text) {
    if (!isWinAnsiChar(ch)) return false;
  }
  return true;
}

function canCharBeDrawn(
  ch: string,
  fontFamily: TextFontFamily,
  bold: boolean,
  italic: boolean,
  pdfSupportedChars?: string
): boolean {
  const code = ch.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (pdfSupportedChars && pdfSupportedChars.includes(ch)) return true;

  const meta = getFontMeta(fontFamily);
  if (meta.kind === 'custom') {
    const customSet = getCachedFontCodePoints(fontFamily, bold, italic);
    if (customSet) {
      if (customSet.has(code)) return true;
      const fallbackFamily = getFallbackTrueTypeFamily(fontFamily);
      const fallbackSet = getCachedFontCodePoints(fallbackFamily, bold, italic);
      if (fallbackSet?.has(code)) return true;
      return false;
    }
    return isWinAnsiChar(ch) || REPLACEMENT_CORE_SYMBOLS.has(code);
  }

  // Standard PDF font + automatic TrueType replacement fallback (Roboto / Merriweather)
  if (isWinAnsiChar(ch)) return true;

  const primaryTtf = getCachedFontCodePoints(fontFamily, bold, italic);
  const altTtf = getCachedFontCodePoints(
    getFallbackTrueTypeFamily(fontFamily) === 'Merriweather' ? 'Roboto' : 'Merriweather',
    bold,
    italic
  );

  if (primaryTtf || altTtf) {
    return Boolean(primaryTtf?.has(code) || altTtf?.has(code));
  }

  // Before async TTF fetch finishes, still allow verified core replacement symbols
  return REPLACEMENT_CORE_SYMBOLS.has(code);
}

export function validateEditableText(
  text: string,
  options: {
    fontFamily?: TextFontFamily;
    bold?: boolean;
    italic?: boolean;
    pdfSupportedChars?: string;
  } = {}
): LatinValidationResult {
  const {
    fontFamily = 'Helvetica',
    bold = false,
    italic = false,
    pdfSupportedChars,
  } = options;

  const unsupported = new Set<string>();
  for (const ch of text) {
    if (!canCharBeDrawn(ch, fontFamily, bold, italic, pdfSupportedChars)) {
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
    message: `Cannot draw character${list.length > 1 ? 's' : ''}: ${preview}${extra}. Remove or replace ${list.length > 1 ? 'them' : 'it'} before applying.`,
  };
}

/**
 * Validates text for export/annotations using replacement TTF glyph support when needed.
 */
export function validateLatinText(text: string): LatinValidationResult {
  return validateEditableText(text);
}

/**
 * Keeps the original leading bullet when editing a bulleted PDF line if the user omits it.
 */
export function preserveLeadingBullet(
  originalLine: Pick<DetectedPdfLine, 'text' | 'leadingBullet'>,
  newText: string
): string {
  const bulletChar =
    originalLine.leadingBullet?.char ??
    originalLine.text.match(LEADING_BULLET_REGEX)?.[1] ??
    null;
  if (!bulletChar) return newText;

  const trimmed = newText.trimStart();
  if (trimmed.length === 0) return newText;
  if (LEADING_BULLET_REGEX.test(trimmed)) return trimmed;
  return `${bulletChar} ${trimmed}`;
}

export function stripLeadingBullet(text: string): {
  bulletChar: string | null;
  bodyText: string;
} {
  const match = text.match(LEADING_BULLET_REGEX);
  if (!match) return { bulletChar: null, bodyText: text };
  return { bulletChar: match[1], bodyText: text.slice(match[0].length) };
}
