/**
 * Browser compatibility helpers so core viewing, uploading, and styling work
 * on older Android Chrome, WebView, and iOS Safari releases.
 */

export async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }

  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file data as binary buffer.'));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Could not read file data.'));
    };
    reader.readAsArrayBuffer(blob);
  });
}

export async function settleAll<T>(promises: Array<Promise<T>>): Promise<void> {
  await Promise.all(
    promises.map((p) =>
      p.then(
        () => undefined,
        () => undefined
      )
    )
  );
}

export function subscribeMediaQueryChange(
  mq: MediaQueryList,
  onChange: (matches: boolean) => void
): () => void {
  const listener = (e: MediaQueryListEvent) => {
    onChange(e.matches);
  };

  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }

  // Fallback for Safari < 14 and older Android WebViews.
  const legacyMq = mq as MediaQueryList & {
    addListener?: (cb: (e: MediaQueryListEvent) => void) => void;
    removeListener?: (cb: (e: MediaQueryListEvent) => void) => void;
  };
  legacyMq.addListener?.(listener);
  return () => legacyMq.removeListener?.(listener);
}
