import type { SignatureAsset } from '../types/annotations';
import { readBlobAsArrayBuffer } from './browserCompat';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Crops transparent margins from a drawn signature canvas and returns a PNG SignatureAsset.
 * Returns null if the canvas contains no visible strokes.
 */
export function trimSignatureCanvas(canvas: HTMLCanvasElement): SignatureAsset | null {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width === 0 || canvas.height === 0) return null;

  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const pad = 8;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = sw;
  outCanvas.height = sh;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const imageDataUrl = outCanvas.toDataURL('image/png');
  const imageBytes = dataUrlToUint8Array(imageDataUrl);

  return {
    imageDataUrl,
    imageBytes,
    mimeType: 'image/png',
    aspectRatio: sw / Math.max(1, sh),
  };
}

/**
 * Loads an uploaded image file (PNG, JPG, WebP) locally and normalizes it into a SignatureAsset.
 */
export async function loadSignatureImageFile(file: File): Promise<SignatureAsset> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error('Please choose a PNG, JPG, or WebP image.');
  }
  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || 1;
    const height = img.naturalHeight || 1;
    const aspectRatio = width / Math.max(1, height);

    // Preserve native PNG/JPG bytes when possible; convert WebP to PNG via canvas.
    if (file.type === 'image/png' || file.type === 'image/jpeg') {
      const buffer = await readBlobAsArrayBuffer(file);
      const imageBytes = new Uint8Array(buffer);
      const mimeType = file.type;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read image data.'));
        reader.readAsDataURL(file);
      });
      return {
        imageDataUrl: dataUrl,
        imageBytes,
        mimeType,
        aspectRatio,
      };
    }

    const canvas = document.createElement('canvas');
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not prepare image canvas.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imageDataUrl = canvas.toDataURL('image/png');
    const imageBytes = dataUrlToUint8Array(imageDataUrl);
    return {
      imageDataUrl,
      imageBytes,
      mimeType: 'image/png',
      aspectRatio: canvas.width / Math.max(1, canvas.height),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
