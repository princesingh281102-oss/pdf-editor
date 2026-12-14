import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { DropZone } from './components/DropZone';
import { HeaderBar } from './components/HeaderBar';
import { PdfViewport } from './components/PdfViewport';
import { StatusBanner } from './components/StatusBanner';
import { ThumbnailSidebar } from './components/ThumbnailSidebar';
import { ZoomFloatingBar } from './components/ZoomFloatingBar';
import { exportPdfBytes } from './pdf/exporter';
import { loadPdfFile } from './pdf/loader';
import { useTheme } from './state/useTheme';
import { PdfAppError, type LoadedPdfDocument, type ZoomMode } from './types/pdf';
import { buildOutputFileName, triggerPdfDownload } from './utils/fileHelpers';

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export function App() {
  const { theme, toggleTheme } = useTheme();

  const [doc, setDoc] = useState<LoadedPdfDocument | null>(null);
  const docRef = useRef<LoadedPdfDocument | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [zoomMode, setZoomMode] = useState<ZoomMode>(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
      ? 'fit-page'
      : 'fit-width'
  );
  const [customScale, setCustomScale] = useState(1);
  const [effectiveScale, setEffectiveScale] = useState(1);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const isSidebarOpen = isDesktop ? true : isMobileDrawerOpen;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (e.matches) {
        setIsMobileDrawerOpen(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [isDraggingOverEditor, setIsDraggingOverEditor] = useState(false);
  const [scrollToPageRequest, setScrollToPageRequest] = useState<{
    pageNumber: number;
    seq: number;
  } | null>(null);
  const scrollSeqRef = useRef(0);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    return () => {
      docRef.current?.dispose().catch(() => {});
    };
  }, []);

  const handleOpenFile = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setLoadError(null);
      setBannerError(null);
      setWarningMessage(null);

      try {
        const result = await loadPdfFile(file);

        // Destroy previous PDFDocumentProxy only after new file succeeds
        const previous = docRef.current;
        if (previous) {
          previous.dispose().catch(() => {});
        }

        setDoc(result.document);
        setCurrentPage(1);
        setZoomMode(isDesktop ? 'fit-page' : 'fit-width');
        setCustomScale(1);
        setScrollToPageRequest(null);

        if (result.warnings.length > 0) {
          setWarningMessage(result.warnings.map((w) => w.message).join(' '));
        }
      } catch (err) {
        const message =
          err instanceof PdfAppError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not open this PDF file.';

        if (docRef.current) {
          setBannerError(message);
        } else {
          setLoadError(message);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [isDesktop]
  );

  const handleZoomChange = useCallback((mode: ZoomMode, scale?: number) => {
    setZoomMode(mode);
    if (mode === 'custom' && typeof scale === 'number') {
      setCustomScale(scale);
    }
  }, []);

  const handleStepZoom = useCallback(
    (direction: 'in' | 'out') => {
      const current = effectiveScale;
      let next = current;

      if (direction === 'in') {
        const found = ZOOM_STEPS.find((s) => s > current + 0.02);
        next = found ?? 3;
      } else {
        const reversed = [...ZOOM_STEPS].reverse();
        const found = reversed.find((s) => s < current - 0.02);
        next = found ?? 0.25;
      }

      setZoomMode('custom');
      setCustomScale(next);
    },
    [effectiveScale]
  );

  const handleSelectPage = useCallback((pageNumber: number) => {
    setCurrentPage(pageNumber);
    scrollSeqRef.current += 1;
    setScrollToPageRequest({ pageNumber, seq: scrollSeqRef.current });
  }, []);

  const handleDownload = useCallback(async () => {
    if (!doc) return;
    setIsExporting(true);
    setBannerError(null);
    try {
      const bytes = await exportPdfBytes(doc);
      const outputName = buildOutputFileName(doc.fileName, doc.hasEdits);
      triggerPdfDownload(bytes, outputName);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to prepare PDF download.';
      setBannerError(message);
    } finally {
      setIsExporting(false);
    }
  }, [doc]);

  const handleEditorDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOverEditor) setIsDraggingOverEditor(true);
  };

  const handleEditorDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingOverEditor(false);
  };

  const handleEditorDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverEditor(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleOpenFile(file);
    }
  };

  if (!doc) {
    return (
      <DropZone
        isLoading={isLoading}
        error={loadError}
        theme={theme}
        onToggleTheme={toggleTheme}
        onFileSelected={(file) => void handleOpenFile(file)}
        onDismissError={() => setLoadError(null)}
      />
    );
  }

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-[#F4F4FC] text-[#14132E] transition-colors dark:bg-[#14132E] dark:text-[#F4F4FC]"
      onDragOver={handleEditorDragOver}
      onDragLeave={handleEditorDragLeave}
      onDrop={handleEditorDrop}
    >
      <HeaderBar
        fileName={doc.fileName}
        currentPage={currentPage}
        totalPages={doc.pages.length}
        theme={theme}
        isSidebarOpen={isSidebarOpen}
        isExporting={isExporting}
        onToggleTheme={toggleTheme}
        onToggleSidebar={() => {
          if (!isDesktop) {
            setIsMobileDrawerOpen((open) => !open);
          }
        }}
        onOpenNewFile={(file) => void handleOpenFile(file)}
        onDownload={() => void handleDownload()}
      />

      {bannerError && (
        <StatusBanner
          variant="error"
          message={bannerError}
          onDismiss={() => setBannerError(null)}
        />
      )}

      {warningMessage && (
        <StatusBanner
          variant="warning"
          message={warningMessage}
          onDismiss={() => setWarningMessage(null)}
        />
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <ThumbnailSidebar
          pdfjsDoc={doc.pdfjsDoc}
          pages={doc.pages}
          currentPage={currentPage}
          isOpen={isSidebarOpen}
          isDesktop={isDesktop}
          onSelectPage={handleSelectPage}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
        />

        <PdfViewport
          pdfjsDoc={doc.pdfjsDoc}
          pages={doc.pages}
          zoomMode={zoomMode}
          customScale={customScale}
          currentPage={currentPage}
          scrollToPageRequest={scrollToPageRequest}
          onActivePageChange={setCurrentPage}
          onEffectiveScaleChange={setEffectiveScale}
        />

        <ZoomFloatingBar
          zoomMode={zoomMode}
          effectiveScale={effectiveScale}
          onZoomChange={handleZoomChange}
          onStepZoom={handleStepZoom}
        />
      </div>

      {isDraggingOverEditor && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#2B2A6F]/20 backdrop-blur-[2px] dark:bg-[#14132E]/65"
        >
          <div className="rounded-2xl border-2 border-dashed border-[#2B2A6F] bg-white px-8 py-6 text-center shadow-lg dark:border-[#FFC233] dark:bg-[#1E1C42]">
            <p className="text-base font-bold text-[#2B2A6F] dark:text-white">
              Drop PDF to open
            </p>
            <p className="mt-1 text-xs text-[#6B6A94] dark:text-[#C8C7E8]">
              Replaces the current document locally
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
