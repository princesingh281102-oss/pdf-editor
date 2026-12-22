import type { ChangeEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ZoomMode } from '../types/pdf';

interface ZoomFloatingBarProps {
  zoomMode: ZoomMode;
  effectiveScale: number;
  onZoomChange: (mode: ZoomMode, scale?: number) => void;
  onStepZoom: (direction: 'in' | 'out') => void;
}

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function ZoomFloatingBar({
  zoomMode,
  effectiveScale,
  onZoomChange,
  onStepZoom,
}: ZoomFloatingBarProps) {
  const selectValue =
    zoomMode === 'fit-width'
      ? 'fit-width'
      : zoomMode === 'fit-page'
        ? 'fit-page'
        : String(effectiveScale);

  const handleSelectChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'fit-width' || val === 'fit-page') {
      onZoomChange(val);
    } else {
      const parsed = Number(val);
      if (!Number.isNaN(parsed)) {
        onZoomChange('custom', parsed);
      }
    }
  };

  return (
    <div
      role="group"
      aria-label="Zoom controls"
      className="absolute right-3 bottom-3 z-20 inline-flex items-center rounded-xl border border-[#DCDCF0] bg-white/95 text-[#2B2A6F] shadow-[0_8px_24px_rgba(20,19,46,0.16)] backdrop-blur-md sm:right-5 sm:bottom-5 dark:border-[#343269] dark:bg-[#19173A]/95 dark:text-[#E2E1F7] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
    >
      <button
        type="button"
        onClick={() => onStepZoom('out')}
        disabled={effectiveScale <= 0.25}
        aria-label="Zoom out"
        title="Zoom out"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-l-xl text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2B2A6F] disabled:opacity-35 dark:text-[#E2E1F7] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
      >
        <Minus className="h-4 w-4" strokeWidth={2.25} />
      </button>

      <div className="relative inline-flex min-h-11 min-w-[60px] items-center justify-center px-1.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[-2px] has-[:focus-visible]:outline-[#2B2A6F] dark:has-[:focus-visible]:outline-[#FFC233]">
        <span
          aria-hidden="true"
          className="text-xs font-bold tracking-tight whitespace-nowrap text-[#2B2A6F] sm:text-sm dark:text-[#E2E1F7]"
        >
          {Math.round(effectiveScale * 100)}%
        </span>

        <select
          aria-label="Zoom level"
          value={selectValue}
          onChange={handleSelectChange}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          <option value="fit-width" className="text-[#14132E]">
            Fit width ({Math.round(effectiveScale * 100)}%)
          </option>
          <option value="fit-page" className="text-[#14132E]">
            Fit page ({Math.round(effectiveScale * 100)}%)
          </option>
          {!ZOOM_PRESETS.some((p) => Math.abs(p - effectiveScale) < 0.005) &&
            zoomMode === 'custom' && (
              <option value={String(effectiveScale)} className="text-[#14132E]">
                {Math.round(effectiveScale * 100)}%
              </option>
            )}
          {ZOOM_PRESETS.map((preset) => (
            <option key={preset} value={String(preset)} className="text-[#14132E]">
              {Math.round(preset * 100)}%
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={() => onStepZoom('in')}
        disabled={effectiveScale >= 3}
        aria-label="Zoom in"
        title="Zoom in"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-xl text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2B2A6F] disabled:opacity-35 dark:text-[#E2E1F7] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
      >
        <Plus className="h-4 w-4" strokeWidth={2.25} />
      </button>
    </div>
  );
}
