export type EditorTool = 'select' | 'text' | 'signature' | 'edit-text';

export type TextFontFamily =
  | 'Helvetica'
  | 'Times'
  | 'Courier'
  | 'Roboto'
  | 'Open Sans'
  | 'Lato'
  | 'Poppins'
  | 'Merriweather'
  | 'Caveat';

export interface TextStyleConfig {
  fontFamily: TextFontFamily;
  fontSizePt: number;
  color: string;
  bold: boolean;
  italic: boolean;
}

export interface TextAnnotation {
  id: string;
  type: 'text';
  pageNumber: number;
  /** Normalized visual X coordinate [0..1] from visual left edge. */
  x: number;
  /** Normalized visual Y coordinate [0..1] from visual top edge. */
  y: number;
  /** Normalized visual box width [0..1] of visual page width. */
  width: number;
  text: string;
  fontFamily: TextFontFamily;
  fontSizePt: number;
  color: string;
  bold: boolean;
  italic: boolean;
}

export interface SignatureAsset {
  imageDataUrl: string;
  imageBytes: Uint8Array;
  mimeType: 'image/png' | 'image/jpeg';
  aspectRatio: number;
}

export interface SignatureAnnotation extends SignatureAsset {
  id: string;
  type: 'signature';
  pageNumber: number;
  /** Normalized visual X coordinate [0..1] from visual left edge. */
  x: number;
  /** Normalized visual Y coordinate [0..1] from visual top edge. */
  y: number;
  /** Normalized visual width [0..1] of visual page width. */
  width: number;
  /** Normalized visual height [0..1] of visual page height. */
  height: number;
}

export type PageAnnotation = TextAnnotation | SignatureAnnotation;

export interface PdfLeadingBullet {
  char: string;
  quad: [number, number, number, number, number, number, number, number];
  bodyQuad: [number, number, number, number, number, number, number, number];
  bodyX: number;
  bodyBaselineVx: number;
  bodyBaselineVy: number;
}

export interface DetectedPdfLine {
  id: string;
  pageNumber: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  baselineVx: number;
  baselineVy: number;
  fontSizePt: number;
  detectedFontName: string;
  fontFamily: TextFontFamily;
  bold: boolean;
  italic: boolean;
  color: string;
  /** Counter-clockwise baseline angle in visual degrees (0 = left-to-right, 90 = bottom-to-top). */
  angleDeg?: number;
  /** Exact visual-space MuPDF quads ([ulx,uly,urx,ury,llx,lly,lrx,lry]) for precise redaction. */
  quads?: Array<[number, number, number, number, number, number, number, number]>;
  /** Set when the line begins with a PDF bullet glyph so the original bullet can be preserved cleanly. */
  leadingBullet?: PdfLeadingBullet;
  /** Extra characters verified drawable by the PDF line's own font. */
  pdfSupportedChars?: string;
}

export interface PdfTextEdit {
  id: string;
  pageNumber: number;
  lineId: string;
  originalLine: DetectedPdfLine;
  action: 'delete' | 'replace';
  replacementText: string;
}

export const DEFAULT_TEXT_STYLE: TextStyleConfig = {
  fontFamily: 'Helvetica',
  fontSizePt: 16,
  color: '#14132E',
  bold: false,
  italic: false,
};

export const TEXT_COLOR_SWATCHES = [
  '#14132E',
  '#2B2A6F',
  '#000000',
  '#B42318',
  '#0B6E4F',
  '#B57B00',
];

export const TEXT_SIZE_PRESETS = [10, 12, 14, 16, 18, 24, 32, 48];
