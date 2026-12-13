import { useRef, type ChangeEvent } from 'react';
import {
  Download,
  FilePlus2,
  Loader2,
  PanelLeft,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ZoomMode } from '../types/pdf';

interface HeaderBarProps {
  fileName: string;
  currentPage: number;
  totalPages: number;
  zoomMode: ZoomMode;
  effectiveScale: number;
  isSidebarOpen: boolean;
  isExporting: boolean;
  onToggleSidebar: () => void;
  onOpenNewFile: (file: File) => void;
  onZoomChange: (mode: ZoomMode, scale?: number) => void;
  onStepZoom: (direction: 'in' | 'out') => void;
  onDownload: () => void;
}

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function HeaderBar({
  fileName,
  currentPage,
  totalPages,
  zoomMode,
  effectiveScale,
  isSidebarOpen,
  isExporting,
  onToggleSidebar,
  onOpenNewFile,
  onZoomChange,
  onStepZoom,
  onDownload,
}: HeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenNewFile(file);
    }
    e.target.value = '';
  };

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

  const renderZoomControls = () => (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onStepZoom('out')}
        disabled={effectiveScale <= 0.25}
        aria-label="Zoom out"
        title="Zoom out"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
      >
        <ZoomOut className="h-4 w-4" />
      </button>

      <select
        aria-label="Zoom level"
        value={selectValue}
        onChange={handleSelectChange}
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium leading-4 whitespace-nowrap text-slate-700 focus:border-blue-500 focus:outline-none"
      >
        <option value="fit-width">
          Fit width ({Math.round(effectiveScale * 100)}%)
        </option>
        <option value="fit-page">
          Fit page ({Math.round(effectiveScale * 100)}%)
        </option>
        {!ZOOM_PRESETS.some((p) => Math.abs(p - effectiveScale) < 0.005) &&
          zoomMode === 'custom' && (
            <option value={String(effectiveScale)}>
              {Math.round(effectiveScale * 100)}%
            </option>
          )}
        {ZOOM_PRESETS.map((preset) => (
          <option key={preset} value={String(preset)}>
            {Math.round(preset * 100)}%
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => onStepZoom('in')}
        disabled={effectiveScale >= 3}
        aria-label="Zoom in"
        title="Zoom in"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
      >
        <ZoomIn className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white">
      <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:px-4">
        {/* Left: sidebar toggle + filename */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isSidebarOpen ? 'Hide thumbnails' : 'Show thumbnails'}
            aria-expanded={isSidebarOpen}
            title={isSidebarOpen ? 'Hide thumbnails' : 'Show thumbnails'}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition ${
              isSidebarOpen
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <PanelLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p
              className="truncate text-sm font-medium text-slate-900"
              title={fileName}
            >
              {fileName}
            </p>
            <p className="hidden text-xs text-slate-500 md:block">
              Page {currentPage} of {totalPages}
            </p>
          </div>
        </div>

        {/* Center: desktop zoom controls */}
        <div className="hidden md:flex md:items-center">
          {renderZoomControls()}
        </div>

        {/* Right: Open + Primary Download CTA */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Open another PDF file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Open another PDF"
            aria-label="Open another PDF"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:px-3"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Open</span>
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={isExporting}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span>{isExporting ? 'Preparing...' : 'Download'}</span>
            <span className="hidden sm:inline">PDF</span>
          </button>
        </div>
      </div>

      {/* Mobile sub-bar: page indicator + zoom controls cleanly laid out for 360px */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 md:hidden">
        <span className="text-xs font-medium text-slate-600">
          Page {currentPage} / {totalPages}
        </span>
        {renderZoomControls()}
      </div>
    </header>
  );
}
