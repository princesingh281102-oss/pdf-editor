import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { Eraser, ImageUp, PenLine, X } from 'lucide-react';
import type { SignatureAsset } from '../types/annotations';
import { loadSignatureImageFile, trimSignatureCanvas } from '../utils/signatureImage';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (asset: SignatureAsset) => void;
}

const INK_COLORS = [
  { label: 'Deep Indigo', value: '#14132E' },
  { label: 'Brand Indigo', value: '#2B2A6F' },
  { label: 'Blue', value: '#1D4ED8' },
];

export function SignatureModal({ isOpen, onClose, onConfirm }: SignatureModalProps) {
  const [tab, setTab] = useState<'draw' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#14132E');
  const [hasDrawn, setHasDrawn] = useState(false);

  const [uploadedAsset, setUploadedAsset] = useState<SignatureAsset | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setUploadError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || tab !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(260, Math.round(rect.width || 440));
    const cssH = Math.max(150, Math.round(rect.height || 180));
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.6;
    }
    setHasDrawn(false);
  }, [isOpen, tab]);

  if (!isOpen) return null;

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.strokeStyle = inkColor;
    ctx.fillStyle = inkColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.3, 0, Math.PI * 2);
    ctx.fill();
    setHasDrawn(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const last = lastPointRef.current;
    if (!canvas || !ctx || !last) return;

    const pt = getCanvasPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
    setHasDrawn(true);
  };

  const handlePointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHasDrawn(false);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    try {
      const asset = await loadSignatureImageFile(file);
      setUploadedAsset(asset);
    } catch (err) {
      setUploadedAsset(null);
      setUploadError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleConfirm = () => {
    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const asset = trimSignatureCanvas(canvas);
      if (!asset) return;
      onConfirm(asset);
      return;
    }

    if (uploadedAsset) {
      onConfirm(uploadedAsset);
    }
  };

  const canConfirm = tab === 'draw' ? hasDrawn : uploadedAsset !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14132E]/60 p-3 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signature-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DCDCF0] bg-white p-4 text-[#14132E] shadow-2xl sm:p-6 dark:border-[#343269] dark:bg-[#1E1C42] dark:text-[#F4F4FC]">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="signature-modal-title"
            className="text-base font-bold text-[#2B2A6F] sm:text-lg dark:text-white"
          >
            Add signature
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close signature dialog"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#4C4B76] hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:text-[#D5D4F0] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F4F4FC] p-1 dark:bg-[#14132E]">
          <button
            type="button"
            onClick={() => setTab('draw')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors sm:text-sm ${
              tab === 'draw'
                ? 'bg-[#FFC233] text-[#14132E]'
                : 'text-[#2B2A6F] hover:bg-white/70 dark:text-[#D5D4F0] dark:hover:bg-white/10'
            }`}
          >
            <PenLine className="h-4 w-4" />
            <span>Draw</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors sm:text-sm ${
              tab === 'upload'
                ? 'bg-[#FFC233] text-[#14132E]'
                : 'text-[#2B2A6F] hover:bg-white/70 dark:text-[#D5D4F0] dark:hover:bg-white/10'
            }`}
          >
            <ImageUp className="h-4 w-4" />
            <span>Upload image</span>
          </button>
        </div>

        {tab === 'draw' ? (
          <div className="mt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2" role="group" aria-label="Ink color">
                <span className="text-xs font-medium text-[#4C4B76] dark:text-[#C8C7E8]">
                  Ink:
                </span>
                {INK_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setInkColor(c.value)}
                    aria-label={c.label}
                    aria-pressed={inkColor === c.value}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      inkColor === c.value
                        ? 'scale-110 border-[#FFC233]'
                        : 'border-[#D4D3EC] dark:border-[#4B498A]'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleClearCanvas}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] dark:text-[#D5D4F0] dark:hover:bg-white/10"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-[#C7C6E6] bg-white dark:border-[#4B498A]">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                aria-label="Signature drawing pad"
                className="block h-44 w-full cursor-crosshair touch-none"
              />
              {!hasDrawn && (
                <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#6B6A94]">
                  Draw your signature here
                </p>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 bottom-7 left-6 border-b border-dashed border-[#D4D3EC]"
              />
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
              aria-label="Upload signature image"
            />

            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C7C6E6] bg-[#F4F4FC] p-5 text-center dark:border-[#4B498A] dark:bg-[#14132E]">
              {uploadedAsset ? (
                <div className="w-full">
                  <div className="mx-auto flex h-32 items-center justify-center rounded-lg bg-white p-3">
                    <img
                      src={uploadedAsset.imageDataUrl}
                      alt="Uploaded signature preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-[#D4D3EC] bg-white px-4 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#4B498A] dark:bg-[#1E1C42] dark:text-white"
                  >
                    Choose different image
                  </button>
                </div>
              ) : (
                <>
                  <ImageUp className="mb-2 h-7 w-7 text-[#2B2A6F] dark:text-[#FFC233]" />
                  <p className="text-xs font-medium text-[#4C4B76] dark:text-[#C8C7E8]">
                    PNG, JPG, or WebP (stays on your device)
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#2B2A6F] px-4 text-xs font-semibold text-white hover:bg-[#22215B] dark:bg-[#FFC233] dark:text-[#14132E]"
                  >
                    Select image
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#B42318] dark:text-[#FDA29B]">
                {uploadError}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#D4D3EC] px-4 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] sm:text-sm dark:border-[#343269] dark:text-[#D5D4F0] dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#FFC233] px-5 text-xs font-bold text-[#14132E] transition-colors hover:bg-[#FFD05C] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
          >
            Use signature
          </button>
        </div>
      </div>
    </div>
  );
}
