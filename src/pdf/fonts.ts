import robotoRegularUrl from '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf?url';
import robotoBoldUrl from '@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf?url';
import robotoItalicUrl from '@expo-google-fonts/roboto/400Regular_Italic/Roboto_400Regular_Italic.ttf?url';
import robotoBoldItalicUrl from '@expo-google-fonts/roboto/700Bold_Italic/Roboto_700Bold_Italic.ttf?url';

import openSansRegularUrl from '@expo-google-fonts/open-sans/400Regular/OpenSans_400Regular.ttf?url';
import openSansBoldUrl from '@expo-google-fonts/open-sans/700Bold/OpenSans_700Bold.ttf?url';
import openSansItalicUrl from '@expo-google-fonts/open-sans/400Regular_Italic/OpenSans_400Regular_Italic.ttf?url';
import openSansBoldItalicUrl from '@expo-google-fonts/open-sans/700Bold_Italic/OpenSans_700Bold_Italic.ttf?url';

import latoRegularUrl from '@expo-google-fonts/lato/400Regular/Lato_400Regular.ttf?url';
import latoBoldUrl from '@expo-google-fonts/lato/700Bold/Lato_700Bold.ttf?url';
import latoItalicUrl from '@expo-google-fonts/lato/400Regular_Italic/Lato_400Regular_Italic.ttf?url';
import latoBoldItalicUrl from '@expo-google-fonts/lato/700Bold_Italic/Lato_700Bold_Italic.ttf?url';

import poppinsRegularUrl from '@expo-google-fonts/poppins/400Regular/Poppins_400Regular.ttf?url';
import poppinsBoldUrl from '@expo-google-fonts/poppins/700Bold/Poppins_700Bold.ttf?url';
import poppinsItalicUrl from '@expo-google-fonts/poppins/400Regular_Italic/Poppins_400Regular_Italic.ttf?url';
import poppinsBoldItalicUrl from '@expo-google-fonts/poppins/700Bold_Italic/Poppins_700Bold_Italic.ttf?url';

import merriweatherRegularUrl from '@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf?url';
import merriweatherBoldUrl from '@expo-google-fonts/merriweather/700Bold/Merriweather_700Bold.ttf?url';
import merriweatherItalicUrl from '@expo-google-fonts/merriweather/400Regular_Italic/Merriweather_400Regular_Italic.ttf?url';
import merriweatherBoldItalicUrl from '@expo-google-fonts/merriweather/700Bold_Italic/Merriweather_700Bold_Italic.ttf?url';

import caveatRegularUrl from '@expo-google-fonts/caveat/400Regular/Caveat_400Regular.ttf?url';
import caveatBoldUrl from '@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf?url';

import fontkit from '@pdf-lib/fontkit';
import type { TextFontFamily } from '../types/annotations';
import { settleAll } from '../utils/browserCompat';

export type FontVariantKey = 'regular' | 'bold' | 'italic' | 'boldItalic';

export interface FontOptionMeta {
  id: TextFontFamily;
  label: string;
  kind: 'standard' | 'custom';
  supportsBold: boolean;
  supportsItalic: boolean;
  cssFamily: string;
  license: string;
  urls?: Partial<Record<FontVariantKey, string>>;
}

export const FONT_OPTIONS: FontOptionMeta[] = [
  {
    id: 'Helvetica',
    label: 'Helvetica',
    kind: 'standard',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: 'Helvetica, Arial, sans-serif',
    license: 'PDF Standard 14 Font',
  },
  {
    id: 'Times',
    label: 'Times',
    kind: 'standard',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"Times New Roman", Times, Georgia, serif',
    license: 'PDF Standard 14 Font',
  },
  {
    id: 'Courier',
    label: 'Courier',
    kind: 'standard',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"Courier New", Courier, monospace',
    license: 'PDF Standard 14 Font',
  },
  {
    id: 'Roboto',
    label: 'Roboto',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"KagazRoboto", sans-serif',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: robotoRegularUrl,
      bold: robotoBoldUrl,
      italic: robotoItalicUrl,
      boldItalic: robotoBoldItalicUrl,
    },
  },
  {
    id: 'Open Sans',
    label: 'Open Sans',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"KagazOpenSans", sans-serif',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: openSansRegularUrl,
      bold: openSansBoldUrl,
      italic: openSansItalicUrl,
      boldItalic: openSansBoldItalicUrl,
    },
  },
  {
    id: 'Lato',
    label: 'Lato',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"KagazLato", sans-serif',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: latoRegularUrl,
      bold: latoBoldUrl,
      italic: latoItalicUrl,
      boldItalic: latoBoldItalicUrl,
    },
  },
  {
    id: 'Poppins',
    label: 'Poppins',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"KagazPoppins", sans-serif',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: poppinsRegularUrl,
      bold: poppinsBoldUrl,
      italic: poppinsItalicUrl,
      boldItalic: poppinsBoldItalicUrl,
    },
  },
  {
    id: 'Merriweather',
    label: 'Merriweather',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: true,
    cssFamily: '"KagazMerriweather", serif',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: merriweatherRegularUrl,
      bold: merriweatherBoldUrl,
      italic: merriweatherItalicUrl,
      boldItalic: merriweatherBoldItalicUrl,
    },
  },
  {
    id: 'Caveat',
    label: 'Caveat (Handwriting)',
    kind: 'custom',
    supportsBold: true,
    supportsItalic: false,
    cssFamily: '"KagazCaveat", cursive',
    license: 'OFL-1.1 (package wrapper MIT)',
    urls: {
      regular: caveatRegularUrl,
      bold: caveatBoldUrl,
    },
  },
];

const FONT_META_MAP = new Map<TextFontFamily, FontOptionMeta>(
  FONT_OPTIONS.map((f) => [f.id, f])
);

export function getFontMeta(family: TextFontFamily): FontOptionMeta {
  return FONT_META_MAP.get(family) ?? FONT_OPTIONS[0];
}

export function resolveFontVariant(
  family: TextFontFamily,
  bold: boolean,
  italic: boolean
): FontVariantKey {
  const meta = getFontMeta(family);
  const useBold = bold && meta.supportsBold;
  const useItalic = italic && meta.supportsItalic;
  if (useBold && useItalic) return 'boldItalic';
  if (useBold) return 'bold';
  if (useItalic) return 'italic';
  return 'regular';
}

function getCacheKey(family: TextFontFamily, variant: FontVariantKey): string {
  return `${family}:${variant}`;
}

function getRegisteredFontFaceName(meta: FontOptionMeta): string {
  return meta.cssFamily.split(',')[0].replace(/["']/g, '').trim();
}

const fontBytesCache = new Map<string, Uint8Array>();
const fontCodePointsCache = new Map<string, Set<number>>();
const inFlightLoads = new Map<string, Promise<Uint8Array>>();
const registeredBrowserFonts = new Set<string>();

export function getFallbackTrueTypeFamily(family: TextFontFamily): TextFontFamily {
  return family === 'Times' || family === 'Merriweather' ? 'Merriweather' : 'Roboto';
}

export function getCachedFontCodePoints(
  family: TextFontFamily,
  bold: boolean,
  italic: boolean
): Set<number> | null {
  const meta = getFontMeta(family);
  const targetFamily = meta.kind === 'standard' ? getFallbackTrueTypeFamily(family) : family;
  const variant = resolveFontVariant(targetFamily, bold, italic);
  const cacheKey = getCacheKey(targetFamily, variant);

  const existing = fontCodePointsCache.get(cacheKey);
  if (existing) return existing;

  const bytes =
    fontBytesCache.get(cacheKey) ??
    fontBytesCache.get(getCacheKey(targetFamily, 'regular'));
  if (!bytes) return null;

  try {
    const parsed = fontkit.create(bytes as unknown as Buffer);
    const set = new Set<number>(parsed.characterSet);
    fontCodePointsCache.set(cacheKey, set);
    return set;
  } catch {
    return null;
  }
}

/**
 * Seeds cached font bytes directly (used in Node/Vitest round-trip tests).
 */
export function seedFontBytesCache(
  family: TextFontFamily,
  bold: boolean,
  italic: boolean,
  bytes: Uint8Array
): void {
  const variant = resolveFontVariant(family, bold, italic);
  const key = getCacheKey(family, variant);
  fontBytesCache.set(key, bytes);
  fontCodePointsCache.delete(key);
}

/**
 * Preloads bundled TrueType replacement fonts so glyph validation and export
 * can draw extended symbols (e.g. ●, •, –, —, €, ©) seamlessly.
 */
export async function preloadReplacementFonts(): Promise<void> {
  await settleAll([
    ensureFontLoaded('Roboto', false, false),
    ensureFontLoaded('Roboto', true, false),
    ensureFontLoaded('Merriweather', false, false),
  ]);
}

/**
 * Lazily fetches a custom font .ttf from same-origin assets and registers it in document.fonts.
 * Standard PDF 14 fonts require no fetch and return null.
 */
export async function ensureFontLoaded(
  family: TextFontFamily,
  bold: boolean,
  italic: boolean
): Promise<Uint8Array | null> {
  const meta = getFontMeta(family);
  if (meta.kind === 'standard') {
    return null;
  }

  const variant = resolveFontVariant(family, bold, italic);
  const cacheKey = getCacheKey(family, variant);

  const registerInBrowser = async (bytes: Uint8Array) => {
    if (
      typeof document === 'undefined' ||
      typeof FontFace === 'undefined' ||
      registeredBrowserFonts.has(cacheKey)
    ) {
      return;
    }

    const faceName = getRegisteredFontFaceName(meta);
    const weight = variant === 'bold' || variant === 'boldItalic' ? '700' : '400';
    const style = variant === 'italic' || variant === 'boldItalic' ? 'italic' : 'normal';
    const face = new FontFace(faceName, new Uint8Array(bytes).buffer, { weight, style });
    await face.load();
    document.fonts.add(face);
    registeredBrowserFonts.add(cacheKey);
  };

  const cached = fontBytesCache.get(cacheKey);
  if (cached) {
    await registerInBrowser(cached);
    return cached;
  }

  const pending = inFlightLoads.get(cacheKey);
  if (pending) {
    const bytes = await pending;
    await registerInBrowser(bytes);
    return bytes;
  }

  const url = meta.urls?.[variant] ?? meta.urls?.regular;
  if (!url) {
    throw new Error(`Missing bundled font file for ${family} (${variant}).`);
  }

  const loadPromise = (async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load font ${family} (${response.status}).`);
    }
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    fontBytesCache.set(cacheKey, bytes);
    return bytes;
  })();

  inFlightLoads.set(cacheKey, loadPromise);
  try {
    const bytes = await loadPromise;
    await registerInBrowser(bytes);
    return bytes;
  } finally {
    inFlightLoads.delete(cacheKey);
  }
}
