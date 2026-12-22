import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { AnnotationOptionsBar, hasActiveOptionsBar } from './components/AnnotationOptionsBar';
import { DropZone } from './components/DropZone';
import { EditorToolbar } from './components/EditorToolbar';
import { HeaderBar } from './components/HeaderBar';
import { PdfViewport } from './components/PdfViewport';
import { SignatureModal } from './components/SignatureModal';
import { StatusBanner } from './components/StatusBanner';
import { ThumbnailSidebar } from './components/ThumbnailSidebar';
import { UniverseBackdrop } from './components/UniverseBackdrop';
import { ZoomFloatingBar } from './components/ZoomFloatingBar';
import { exportPdfWithReport, hasEffectiveAnnotations } from './pdf/exporter';
import { ensureFontLoaded, getFontMeta, preloadReplacementFonts } from './pdf/fonts';
import { loadPdfFile } from './pdf/loader';
import { detectPageTextLinesWithMuPdf } from './pdf/mupdfTextEngine';
import { useHistory } from './state/useHistory';
import { useTheme } from './state/useTheme';
import { preserveLeadingBullet } from './utils/latinValidation';
import {
  DEFAULT_TEXT_STYLE,
  type DetectedPdfLine,
  type EditorTool,
  type PageAnnotation,
  type PdfTextEdit,
  type SignatureAsset,
  type TextStyleConfig,
} from './types/annotations';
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
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [customScale, setCustomScale] = useState(1);
  const [effectiveScale, setEffectiveScale] = useState(1);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const isSidebarOpen = isDesktop ? true : isMobileDrawerOpen;

  const {
    present: historyDoc,
    canUndo,
    canRedo,
    commit: commitHistory,
    replacePresent: replaceHistory,
    commitFromSnapshot: commitHistoryFromSnapshot,
    undo,
    redo,
    reset: resetHistory,
  } = useHistory<{ annotations: PageAnnotation[]; pdfTextEdits: PdfTextEdit[] }>({
    annotations: [],
    pdfTextEdits: [],
  });

  const annotations = historyDoc.annotations;
  const pdfTextEdits = historyDoc.pdfTextEdits;
  const pdfTextEditsRef = useRef(pdfTextEdits);
  pdfTextEditsRef.current = pdfTextEdits;

  const commitAnnotations = useCallback(
    (nextOrUpdater: PageAnnotation[] | ((prev: PageAnnotation[]) => PageAnnotation[])) => {
      commitHistory((prev) => {
        const nextAnns =
          typeof nextOrUpdater === 'function' ? nextOrUpdater(prev.annotations) : nextOrUpdater;
        if (Object.is(nextAnns, prev.annotations)) return prev;
        return { ...prev, annotations: nextAnns };
      });
    },
    [commitHistory]
  );

  const replaceAnnotations = useCallback(
    (nextAnns: PageAnnotation[]) => {
      replaceHistory((prev) =>
        Object.is(nextAnns, prev.annotations) ? prev : { ...prev, annotations: nextAnns }
      );
    },
    [replaceHistory]
  );

  const commitFromSnapshot = useCallback(
    (before: PageAnnotation[], after: PageAnnotation[]) => {
      if (Object.is(before, after)) return;
      const edits = pdfTextEditsRef.current;
      commitHistoryFromSnapshot(
        { annotations: before, pdfTextEdits: edits },
        { annotations: after, pdfTextEdits: edits }
      );
    },
    [commitHistoryFromSnapshot]
  );

  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textDefaults, setTextDefaults] = useState<TextStyleConfig>(DEFAULT_TEXT_STYLE);
  const [isFontLoading, setIsFontLoading] = useState(false);
  const [pendingSignature, setPendingSignature] = useState<SignatureAsset | null>(null);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);

  const [detectedLinesByPage, setDetectedLinesByPage] = useState<
    Record<number, DetectedPdfLine[]>
  >({});
  const [isLoadingMuPdf, setIsLoadingMuPdf] = useState(false);
  const [muPdfLoadError, setMuPdfLoadError] = useState<string | null>(null);
  const [selectedPdfLine, setSelectedPdfLine] = useState<DetectedPdfLine | null>(null);

  const selectedPdfLineEdit = useMemo(
    () =>
      selectedPdfLine
        ? (pdfTextEdits.find((e) => e.lineId === selectedPdfLine.id) ?? null)
        : null,
    [pdfTextEdits, selectedPdfLine]
  );

  // Lazily load MuPDF WASM and detect existing text lines when Edit text tool is active
  useEffect(() => {
    if (!doc || activeTool !== 'edit-text') return;
    if (detectedLinesByPage[currentPage]) {
      setIsLoadingMuPdf(false);
      setMuPdfLoadError(null);
      return;
    }

    let cancelled = false;
    setIsLoadingMuPdf(true);
    setMuPdfLoadError(null);

    Promise.all([
      detectPageTextLinesWithMuPdf(doc.originalBytes, currentPage),
      preloadReplacementFonts().catch(() => {}),
    ])
      .then(([lines]) => {
        if (cancelled) return;
        setDetectedLinesByPage((prev) => ({ ...prev, [currentPage]: lines }));
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.message
            ? `Failed to load text editor: ${err.message}`
            : 'Failed to load the MuPDF text editor. Please reload and try again.';
        setMuPdfLoadError(msg);
        setBannerError(msg);
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoadingMuPdf(false);
      });

    return () => {
      cancelled = true;
    };
  }, [doc, activeTool, currentPage, detectedLinesByPage]);

  const selectedAnnotation = useMemo(
    () => annotations.find((a) => a.id === selectedId) ?? null,
    [annotations, selectedId]
  );

  // Clear selection if undo/redo removes the selected item
  useEffect(() => {
    if (selectedId && !annotations.some((a) => a.id === selectedId)) {
      setSelectedId(null);
      setEditingTextId(null);
    }
  }, [annotations, selectedId]);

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

  const handleDeleteAnnotation = useCallback(
    (id: string) => {
      commitAnnotations((prev) => prev.filter((item) => item.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setEditingTextId(null);
      }
    },
    [commitAnnotations, selectedId]
  );

  // Keyboard shortcuts: Undo/Redo, Delete, Escape
  useEffect(() => {
    if (!doc) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement;

      if (e.key === 'Escape') {
        if (isSignatureModalOpen) {
          setIsSignatureModalOpen(false);
          return;
        }
        if (selectedPdfLine) {
          setSelectedPdfLine(null);
          return;
        }
        if (!isTextInput) {
          setSelectedId(null);
          setActiveTool('select');
        }
        return;
      }

      if (isTextInput) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteAnnotation(selectedId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, isSignatureModalOpen, selectedPdfLine, selectedId, undo, redo, handleDeleteAnnotation]);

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
        setZoomMode('fit-width');
        setCustomScale(1);
        setScrollToPageRequest(null);

        resetHistory({ annotations: [], pdfTextEdits: [] });
        setDetectedLinesByPage({});
        setMuPdfLoadError(null);
        setSelectedPdfLine(null);
        setActiveTool('select');
        setSelectedId(null);
        setEditingTextId(null);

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
    [resetHistory]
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

  const handleSelectTool = useCallback(
    (tool: EditorTool) => {
      setEditingTextId(null);
      if (tool !== 'edit-text') {
        setSelectedPdfLine(null);
      }
      if (tool === 'signature') {
        setSelectedId(null);
        if (!pendingSignature || activeTool === 'signature') {
          setIsSignatureModalOpen(true);
        }
        setActiveTool('signature');
        return;
      }
      if (tool === 'text' || tool === 'edit-text') {
        setSelectedId(null);
      }
      setActiveTool(tool);
    },
    [activeTool, pendingSignature]
  );

  const handleReplacePdfLine = useCallback(
    (line: DetectedPdfLine, newText: string) => {
      ensureFontLoaded(line.fontFamily, line.bold, line.italic).catch(() => {});
      const finalText = preserveLeadingBullet(line, newText);
      commitHistory((prev) => {
        const filtered = prev.pdfTextEdits.filter((e) => e.lineId !== line.id);
        return {
          ...prev,
          pdfTextEdits: [
            ...filtered,
            {
              id: `edit-${line.id}`,
              pageNumber: line.pageNumber,
              lineId: line.id,
              originalLine: line,
              action: 'replace',
              replacementText: finalText,
            },
          ],
        };
      });
      setSelectedPdfLine(null);
    },
    [commitHistory]
  );

  const handleDeletePdfLine = useCallback(
    (line: DetectedPdfLine) => {
      commitHistory((prev) => {
        const filtered = prev.pdfTextEdits.filter((e) => e.lineId !== line.id);
        return {
          ...prev,
          pdfTextEdits: [
            ...filtered,
            {
              id: `edit-${line.id}`,
              pageNumber: line.pageNumber,
              lineId: line.id,
              originalLine: line,
              action: 'delete',
              replacementText: '',
            },
          ],
        };
      });
      setSelectedPdfLine(null);
    },
    [commitHistory]
  );

  const handleRevertPdfLine = useCallback(
    (lineId: string) => {
      commitHistory((prev) => ({
        ...prev,
        pdfTextEdits: prev.pdfTextEdits.filter((e) => e.lineId !== lineId),
      }));
      setSelectedPdfLine(null);
    },
    [commitHistory]
  );

  const handleAddAnnotation = useCallback(
    (ann: PageAnnotation, nextTool?: EditorTool) => {
      commitAnnotations((prev) => [...prev, ann]);
      setSelectedId(ann.id);
      if (nextTool) {
        setActiveTool(nextTool);
      }
    },
    [commitAnnotations]
  );

  const handleUpdateTextStyle = useCallback(
    (patch: Partial<TextStyleConfig>) => {
      const currentStyle: TextStyleConfig =
        selectedAnnotation?.type === 'text'
          ? {
              fontFamily: selectedAnnotation.fontFamily,
              fontSizePt: selectedAnnotation.fontSizePt,
              color: selectedAnnotation.color,
              bold: selectedAnnotation.bold,
              italic: selectedAnnotation.italic,
            }
          : textDefaults;

      const nextStyle: TextStyleConfig = { ...currentStyle, ...patch };
      const meta = getFontMeta(nextStyle.fontFamily);
      if (!meta.supportsBold) nextStyle.bold = false;
      if (!meta.supportsItalic) nextStyle.italic = false;

      const normalizedPatch: Partial<TextStyleConfig> = {
        ...patch,
        bold: nextStyle.bold,
        italic: nextStyle.italic,
      };

      setTextDefaults((prev) => ({ ...prev, ...normalizedPatch }));
      if (selectedAnnotation?.type === 'text') {
        commitAnnotations((prev) =>
          prev.map((item) =>
            item.id === selectedAnnotation.id && item.type === 'text'
              ? { ...item, ...normalizedPatch }
              : item
          )
        );
      }

      if (meta.kind === 'custom') {
        setIsFontLoading(true);
        ensureFontLoaded(nextStyle.fontFamily, nextStyle.bold, nextStyle.italic)
          .catch((err) => {
            const msg = err instanceof Error ? err.message : 'Failed to load font.';
            setBannerError(msg);
          })
          .finally(() => {
            setIsFontLoading(false);
          });
      }
    },
    [selectedAnnotation, textDefaults, commitAnnotations]
  );

  const handleDownload = useCallback(async () => {
    if (!doc) return;
    setIsExporting(true);
    setBannerError(null);
    try {
      const { bytes, lineRemovalReports } = await exportPdfWithReport(
        doc,
        annotations,
        pdfTextEdits
      );
      const unremoved = lineRemovalReports.filter((r) => r.location === 'not-found');
      if (unremoved.length > 0) {
        setWarningMessage(
          `Could not locate content-stream text operators for ${unremoved.length} edited line(s); original text may remain.`
        );
      }
      const hasEdits =
        doc.hasEdits || hasEffectiveAnnotations(annotations, pdfTextEdits);
      const outputName = buildOutputFileName(doc.fileName, hasEdits);
      triggerPdfDownload(bytes, outputName);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to prepare PDF download.';
      setBannerError(message);
    } finally {
      setIsExporting(false);
    }
  }, [doc, annotations, pdfTextEdits]);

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

  const showOptionsStrip = hasActiveOptionsBar(
    activeTool,
    selectedAnnotation,
    pendingSignature
  );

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
        <UniverseBackdrop />
        <ThumbnailSidebar
          pdfjsDoc={doc.pdfjsDoc}
          pages={doc.pages}
          currentPage={currentPage}
          isOpen={isSidebarOpen}
          isDesktop={isDesktop}
          onSelectPage={handleSelectPage}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
        />

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <AnnotationOptionsBar
            activeTool={activeTool}
            selectedAnnotation={selectedAnnotation}
            textDefaults={textDefaults}
            pendingSignature={pendingSignature}
            isFontLoading={isFontLoading}
            isLoadingMuPdf={isLoadingMuPdf}
            muPdfLoadError={muPdfLoadError}
            selectedPdfLine={selectedPdfLine}
            selectedPdfLineEdit={selectedPdfLineEdit}
            currentPageHasDetectedText={
              detectedLinesByPage[currentPage]
                ? detectedLinesByPage[currentPage].length > 0
                : null
            }
            onUpdateTextStyle={handleUpdateTextStyle}
            onOpenSignatureModal={() => setIsSignatureModalOpen(true)}
            onDeleteSelected={() => {
              if (selectedId) handleDeleteAnnotation(selectedId);
            }}
            onRevertPdfLine={handleRevertPdfLine}
          />

          <div className="relative order-1 min-h-0 flex-1 sm:order-2">
            <PdfViewport
              pdfjsDoc={doc.pdfjsDoc}
              pages={doc.pages}
              zoomMode={zoomMode}
              customScale={customScale}
              currentPage={currentPage}
              scrollToPageRequest={scrollToPageRequest}
              onActivePageChange={setCurrentPage}
              onEffectiveScaleChange={setEffectiveScale}
              annotations={annotations}
              activeTool={activeTool}
              selectedId={selectedId}
              editingTextId={editingTextId}
              textDefaults={textDefaults}
              pendingSignature={pendingSignature}
              onSelectAnnotation={setSelectedId}
              onStartEditingText={setEditingTextId}
              onAddAnnotation={handleAddAnnotation}
              onSetTool={setActiveTool}
              onPreviewAnnotations={replaceAnnotations}
              onCommitSnapshot={commitFromSnapshot}
              onDeleteAnnotation={handleDeleteAnnotation}
              detectedLinesByPage={detectedLinesByPage}
              pdfTextEdits={pdfTextEdits}
              selectedPdfLineId={selectedPdfLine?.id ?? null}
              onSelectPdfLine={setSelectedPdfLine}
              onReplacePdfLine={handleReplacePdfLine}
              onDeletePdfLine={handleDeletePdfLine}
              onCancelPdfLine={() => setSelectedPdfLine(null)}
            />

            <ZoomFloatingBar
              zoomMode={zoomMode}
              effectiveScale={effectiveScale}
              onZoomChange={handleZoomChange}
              onStepZoom={handleStepZoom}
            />
          </div>

          <EditorToolbar
            activeTool={activeTool}
            canUndo={canUndo}
            canRedo={canRedo}
            hasOptionsStrip={showOptionsStrip}
            onSelectTool={handleSelectTool}
            onUndo={undo}
            onRedo={redo}
          />
        </div>
      </div>

      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => {
          setIsSignatureModalOpen(false);
          if (!pendingSignature && activeTool === 'signature') {
            setActiveTool('select');
          }
        }}
        onConfirm={(asset) => {
          setPendingSignature(asset);
          setIsSignatureModalOpen(false);
          setActiveTool('signature');
        }}
      />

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
