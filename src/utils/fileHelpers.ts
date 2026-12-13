export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/**
 * Checks whether the byte stream contains a `%PDF-` signature within the first 1024 bytes.
 */
export function hasPdfHeader(bytes: Uint8Array): boolean {
  const scanLimit = Math.min(bytes.length, 1024);
  if (scanLimit < 5) return false;
  // ASCII: % P D F -
  for (let i = 0; i <= scanLimit - 5; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

export function buildOutputFileName(originalName: string, hasEdits: boolean): string {
  const safeName = originalName.trim() || 'document.pdf';
  if (!hasEdits) {
    return safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
  }
  const base = safeName.replace(/\.pdf$/i, '');
  return `${base}-edited.pdf`;
}

export function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
