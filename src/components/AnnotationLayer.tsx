import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import {
  computeInPlaceLineEditorLayout,
  getCssFontFamily,
  TEXT_LINE_HEIGHT_FACTOR,
} from '../pdf/coordinates';
import {
  preserveLeadingBullet,
  stripLeadingBullet,
  validateEditableText,
} from '../utils/latinValidation';
import type {
  DetectedPdfLine,
  EditorTool,
  PageAnnotation,
  PdfTextEdit,
  SignatureAsset,
  TextAnnotation,
  TextStyleConfig,
} from '../types/annotations';
import type { PageMeta } from '../types/pdf';

interface AnnotationLayerProps {
  page: PageMeta;
  scale: number;
  displayWidth: number;
  displayHeight: number;
  annotations: PageAnnotation[];
  allAnnotations: PageAnnotation[];
  activeTool: EditorTool;
  selectedId: string | null;
  editingTextId: string | null;
  textDefaults: TextStyleConfig;
  pendingSignature: SignatureAsset | null;
  onSelectAnnotation: (id: string | null) => void;
  onStartEditingText: (id: string | null) => void;
  onAddAnnotation: (ann: PageAnnotation, nextTool?: EditorTool) => void;
  onSetTool: (tool: EditorTool) => void;
  onPreviewAnnotations: (next: PageAnnotation[]) => void;
  onCommitSnapshot: (before: PageAnnotation[], after: PageAnnotation[]) => void;
  onDeleteAnnotation: (id: string) => void;
  detectedLines: DetectedPdfLine[];
  pdfTextEdits: PdfTextEdit[];
  editBgColors: Record<string, string>;
  selectedPdfLineId: string | null;
  onSelectPdfLine: (line: DetectedPdfLine | null) => void;
  onReplacePdfLine: (line: DetectedPdfLine, newText: string) => void;
  onDeletePdfLine: (line: DetectedPdfLine) => void;
  onCancelPdfLine: () => void;
}

type DragInteraction =
  | {
      kind: 'move';
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      moved: boolean;
      snapshot: PageAnnotation[];
    }
  | {
      kind: 'resize-sig';
      id: string;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      anchorX: number;
      anchorY: number;
      origW: number;
      origH: number;
      aspectRatio: number;
      moved: boolean;
      snapshot: PageAnnotation[];
    }
  | {
      kind: 'resize-text-width';
      id: string;
      startX: number;
      origX: number;
      origW: number;
      moved: boolean;
      snapshot: PageAnnotation[];
    }
  | {
      kind: 'resize-text-scale';
      id: string;
      startX: number;
      origX: number;
      origW: number;
      origFontSizePt: number;
      moved: boolean;
      snapshot: PageAnnotation[];
    };

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ann-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AnnotationLayer({
  page,
  scale,
  displayWidth,
  displayHeight,
  annotations,
  allAnnotations,
  activeTool,
  selectedId,
  editingTextId,
  textDefaults,
  pendingSignature,
  onSelectAnnotation,
  onStartEditingText,
  onAddAnnotation,
  onSetTool,
  onPreviewAnnotations,
  onCommitSnapshot,
  onDeleteAnnotation,
  detectedLines,
  pdfTextEdits,
  editBgColors,
  selectedPdfLineId,
  onSelectPdfLine,
  onReplacePdfLine,
  onDeletePdfLine,
  onCancelPdfLine,
}: AnnotationLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const latestAllRef = useRef(allAnnotations);
  latestAllRef.current = allAnnotations;

  const textEditSnapshotRef = useRef<{ id: string; snapshot: PageAnnotation[] } | null>(
    null
  );
  const [textareaEl, setTextareaEl] = useState<HTMLTextAreaElement | null>(null);
  const [draftLineText, setDraftLineText] = useState('');
  const inlineInputRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedPdfLine =
    selectedPdfLineId
      ? (detectedLines.find((l) => l.id === selectedPdfLineId) ?? null)
      : null;
  const selectedPdfLineEdit =
    selectedPdfLine
      ? (pdfTextEdits.find((e) => e.lineId === selectedPdfLine.id) ?? null)
      : null;

  useEffect(() => {
    if (!selectedPdfLine) {
      setDraftLineText('');
      return;
    }
    const initial =
      selectedPdfLineEdit?.action === 'replace'
        ? selectedPdfLineEdit.replacementText
        : selectedPdfLine.text;
    setDraftLineText(initial);
    requestAnimationFrame(() => {
      const el = inlineInputRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    });
  }, [selectedPdfLine?.id, selectedPdfLineEdit?.action, selectedPdfLineEdit?.replacementText]);

  useEffect(() => {
    if (!editingTextId || !textareaEl) return;
    textareaEl.focus();
    const len = textareaEl.value.length;
    textareaEl.setSelectionRange(len, len);
  }, [editingTextId, textareaEl]);

  useEffect(() => {
    if (!textareaEl) return;
    textareaEl.style.height = 'auto';
    textareaEl.style.height = `${Math.max(textareaEl.scrollHeight, 24)}px`;
  });

  const handleBackgroundClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== layerRef.current) return;
    const rect = layerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = clamp((e.clientX - rect.left) / rect.width, 0, 0.92);
    const normY = clamp((e.clientY - rect.top) / rect.height, 0, 0.94);

    if (activeTool === 'text') {
      const boxW = Math.min(0.36, 1 - normX);
      const id = createId();
      const newText: TextAnnotation = {
        id,
        type: 'text',
        pageNumber: page.pageNumber,
        x: normX,
        y: normY,
        width: Math.max(0.18, boxW),
        text: '',
        fontFamily: textDefaults.fontFamily,
        fontSizePt: textDefaults.fontSizePt,
        color: textDefaults.color,
        bold: textDefaults.bold,
        italic: textDefaults.italic,
      };
      textEditSnapshotRef.current = { id, snapshot: allAnnotations };
      onPreviewAnnotations([...allAnnotations, newText]);
      onSelectAnnotation(id);
      onSetTool('select');
      onStartEditingText(id);
      return;
    }

    if (activeTool === 'signature' && pendingSignature) {
      const sigW = 0.24;
      const sigH = clamp(
        (sigW * page.widthPt) / (pendingSignature.aspectRatio * page.heightPt),
        0.04,
        0.45
      );
      const x = clamp(normX - sigW / 2, 0, 1 - sigW);
      const y = clamp(normY - sigH / 2, 0, 1 - sigH);
      const id = createId();
      onAddAnnotation(
        {
          id,
          type: 'signature',
          pageNumber: page.pageNumber,
          x,
          y,
          width: sigW,
          height: sigH,
          ...pendingSignature,
        },
        'select'
      );
      return;
    }

    if (activeTool === 'edit-text') {
      onSelectPdfLine(null);
      return;
    }

    onStartEditingText(null);
    onSelectAnnotation(null);
  };

  const startMove = (e: PointerEvent<HTMLDivElement>, ann: PageAnnotation) => {
    if (editingTextId === ann.id) return;
    e.stopPropagation();

    const wasSelected = selectedId === ann.id;
    onSelectAnnotation(ann.id);

    const annHeightNorm =
      ann.type === 'signature'
        ? ann.height
        : clamp((ann.fontSizePt * 1.4) / Math.max(1, page.heightPt), 0.03, 0.4);

    dragRef.current = {
      kind: 'move',
      id: ann.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: ann.x,
      origY: ann.y,
      origW: ann.width,
      origH: annHeightNorm,
      moved: false,
      snapshot: allAnnotations,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    // Store whether it was already selected for tap-to-edit on mobile
    e.currentTarget.dataset.wasSelected = wasSelected ? '1' : '0';
  };

  const startResizeSignature = (
    e: PointerEvent<HTMLButtonElement>,
    ann: Extract<PageAnnotation, { type: 'signature' }>,
    corner: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    const anchorX = corner.includes('w') ? ann.x + ann.width : ann.x;
    const anchorY = corner.includes('n') ? ann.y + ann.height : ann.y;

    dragRef.current = {
      kind: 'resize-sig',
      id: ann.id,
      corner,
      startX: e.clientX,
      startY: e.clientY,
      anchorX,
      anchorY,
      origW: ann.width,
      origH: ann.height,
      aspectRatio: ann.aspectRatio,
      moved: false,
      snapshot: allAnnotations,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const startResizeTextWidth = (
    e: PointerEvent<HTMLButtonElement>,
    ann: TextAnnotation
  ) => {
    e.stopPropagation();
    dragRef.current = {
      kind: 'resize-text-width',
      id: ann.id,
      startX: e.clientX,
      origX: ann.x,
      origW: ann.width,
      moved: false,
      snapshot: allAnnotations,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const startResizeTextScale = (
    e: PointerEvent<HTMLButtonElement>,
    ann: TextAnnotation
  ) => {
    e.stopPropagation();
    dragRef.current = {
      kind: 'resize-text-scale',
      id: ann.id,
      startX: e.clientX,
      origX: ann.x,
      origW: ann.width,
      origFontSizePt: ann.fontSizePt,
      moved: false,
      snapshot: allAnnotations,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || displayWidth <= 0 || displayHeight <= 0) return;

    const dxPx = e.clientX - drag.startX;
    const dyPx =
      drag.kind === 'move' || drag.kind === 'resize-sig'
        ? e.clientY - drag.startY
        : 0;
    if (!drag.moved && Math.hypot(dxPx, dyPx) < 3) return;
    drag.moved = true;

    const dxNorm = dxPx / displayWidth;
    const dyNorm = dyPx / displayHeight;

    if (drag.kind === 'move') {
      const nextX = clamp(drag.origX + dxNorm, 0, Math.max(0, 1 - drag.origW));
      const nextY = clamp(drag.origY + dyNorm, 0, Math.max(0, 1 - drag.origH));
      onPreviewAnnotations(
        drag.snapshot.map((item) =>
          item.id === drag.id ? { ...item, x: nextX, y: nextY } : item
        )
      );
      return;
    }

    if (drag.kind === 'resize-sig') {
      const signX = drag.corner.includes('w') ? -1 : 1;
      const rawW = drag.origW + signX * dxNorm;
      const minW = 0.06;
      const maxWByLeft = drag.corner.includes('w') ? drag.anchorX : 1 - drag.anchorX;

      const pageRatio = page.widthPt / Math.max(1, page.heightPt);
      const maxHByTop = drag.corner.includes('n') ? drag.anchorY : 1 - drag.anchorY;
      const maxWByHeight = (maxHByTop * drag.aspectRatio) / pageRatio;

      const nextW = clamp(rawW, minW, Math.max(minW, Math.min(maxWByLeft, maxWByHeight)));
      const nextH = (nextW * pageRatio) / drag.aspectRatio;

      const nextX = drag.corner.includes('w') ? drag.anchorX - nextW : drag.anchorX;
      const nextY = drag.corner.includes('n') ? drag.anchorY - nextH : drag.anchorY;

      onPreviewAnnotations(
        drag.snapshot.map((item) =>
          item.id === drag.id && item.type === 'signature'
            ? { ...item, x: nextX, y: nextY, width: nextW, height: nextH }
            : item
        )
      );
      return;
    }

    if (drag.kind === 'resize-text-width') {
      const maxW = Math.max(0.08, 1 - drag.origX);
      const nextW = clamp(drag.origW + dxNorm, 0.08, maxW);
      onPreviewAnnotations(
        drag.snapshot.map((item) =>
          item.id === drag.id && item.type === 'text'
            ? { ...item, width: nextW }
            : item
        )
      );
      return;
    }

    if (drag.kind === 'resize-text-scale') {
      const maxW = Math.max(0.08, 1 - drag.origX);
      const nextW = clamp(drag.origW + dxNorm, 0.08, maxW);
      const factor = nextW / Math.max(0.08, drag.origW);
      const nextFontSize = clamp(Math.round(drag.origFontSizePt * factor), 8, 72);
      onPreviewAnnotations(
        drag.snapshot.map((item) =>
          item.id === drag.id && item.type === 'text'
            ? { ...item, width: nextW, fontSizePt: nextFontSize }
            : item
        )
      );
    }
  };

  const finishInteraction = (e: PointerEvent<HTMLElement>, ann?: PageAnnotation) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (drag.moved) {
      onCommitSnapshot(drag.snapshot, latestAllRef.current);
      return;
    }

    // Tap on an already-selected text annotation opens editing cleanly on touch devices
    if (
      ann &&
      ann.type === 'text' &&
      drag.kind === 'move' &&
      e.currentTarget.dataset.wasSelected === '1'
    ) {
      textEditSnapshotRef.current = { id: ann.id, snapshot: allAnnotations };
      onStartEditingText(ann.id);
    }
  };

  const cursorClass =
    activeTool === 'text'
      ? 'cursor-text'
      : activeTool === 'signature' && pendingSignature
        ? 'cursor-crosshair'
        : 'cursor-default';

  return (
    <div
      ref={layerRef}
      onClick={handleBackgroundClick}
      className={`absolute inset-0 z-10 select-none ${cursorClass}`}
      data-annotation-layer={page.pageNumber}
    >
      {/* Immediate WYSIWYG preview of applied PDF text edits (delete / replace) */}
      {pdfTextEdits
        .filter((e) => e.pageNumber === page.pageNumber)
        .map((edit) => {
          const line = edit.originalLine;
          const bgHex = editBgColors[line.id] ?? '#ffffff';
          const { bulletChar, bodyText } = stripLeadingBullet(edit.replacementText);
          const keepLeadingBullet =
            edit.action === 'replace' &&
            Boolean(line.leadingBullet && bulletChar === line.leadingBullet.char);

          const maskLeft = (keepLeadingBullet ? line.leadingBullet!.bodyX : line.x) * displayWidth;
          const maskRight = (line.x + line.width) * displayWidth;
          const maskTop = line.y * displayHeight;
          const maskW = Math.max(4, maskRight - maskLeft);
          const maskH = Math.max(4, line.height * displayHeight);

          const drawText = keepLeadingBullet ? bodyText : edit.replacementText;
          const drawVx = keepLeadingBullet ? line.leadingBullet!.bodyBaselineVx : line.baselineVx;
          const drawVy = keepLeadingBullet ? line.leadingBullet!.bodyBaselineVy : line.baselineVy;

          return (
            <div
              key={edit.id}
              data-pdf-edit-preview={line.id}
              data-pdf-edit-action={edit.action}
              className="pointer-events-none absolute inset-0"
            >
              {/* Mask the original rendered PDF glyphs with sampled background fill */}
              <div
                style={{
                  left: `${Math.max(0, maskLeft - 1)}px`,
                  top: `${Math.max(0, maskTop - 1)}px`,
                  width: `${maskW + 2}px`,
                  height: `${maskH + 2}px`,
                  backgroundColor: bgHex,
                }}
                className="absolute"
              />
              {edit.action === 'replace' && (
                <span
                  style={{
                    left: `${drawVx * scale}px`,
                    top: `${drawVy * scale}px`,
                    transformOrigin: '0 0',
                    transform: `rotate(${-(line.angleDeg ?? 0)}deg) translateY(-0.82em)`,
                    fontFamily: getCssFontFamily(line.fontFamily),
                    fontWeight: line.bold ? 700 : 400,
                    fontStyle: line.italic ? 'italic' : 'normal',
                    fontSize: `${line.fontSizePt * scale}px`,
                    lineHeight: 1,
                    color: line.color,
                  }}
                  className="absolute whitespace-nowrap select-none"
                >
                  {drawText}
                </span>
              )}
            </div>
          );
        })}

      {/* Existing PDF text lines (non-overlapping click targets when Edit text tool is active) */}
      {(activeTool === 'edit-text' ? detectedLines : []).map((line) => {
        const edit = pdfTextEdits.find((e) => e.lineId === line.id);
        const isLineSelected = selectedPdfLineId === line.id;
        return (
          <button
            key={line.id}
            type="button"
            data-pdf-line-id={line.id}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPdfLine(line);
            }}
            title={line.text}
            style={{
              left: `${line.x * displayWidth}px`,
              top: `${line.y * displayHeight}px`,
              width: `${Math.max(4, line.width * displayWidth)}px`,
              height: `${Math.max(4, line.height * displayHeight)}px`,
            }}
            className={`absolute z-10 cursor-pointer rounded-[2px] text-left transition ${
              isLineSelected
                ? 'pointer-events-none opacity-0'
                : edit?.action === 'delete'
                  ? 'ring-1 ring-dashed ring-red-500/70 hover:bg-red-500/10'
                  : edit?.action === 'replace'
                    ? 'ring-1 ring-emerald-600/60 hover:bg-emerald-500/10'
                    : 'bg-[#2B2A6F]/[0.03] ring-1 ring-[#2B2A6F]/20 hover:bg-[#FFC233]/20 hover:ring-[#2B2A6F]/70'
            }`}
          />
        );
      })}

      {/* True in-place editor directly over the selected PDF line (no separate popup) */}
      {activeTool === 'edit-text' &&
        selectedPdfLine &&
        (() => {
          const candidateText = preserveLeadingBullet(selectedPdfLine, draftLineText);
          const { bulletChar, bodyText } = stripLeadingBullet(candidateText);
          const keepLeadingBullet = Boolean(
            selectedPdfLine.leadingBullet && bulletChar === selectedPdfLine.leadingBullet.char
          );
          const textToCheck = keepLeadingBullet ? bodyText : candidateText;
          const validation =
            draftLineText.length > 0
              ? validateEditableText(textToCheck, {
                  fontFamily: selectedPdfLine.fontFamily,
                  bold: selectedPdfLine.bold,
                  italic: selectedPdfLine.italic,
                  pdfSupportedChars: selectedPdfLine.pdfSupportedChars,
                })
              : { valid: true, message: null };
          const canApply = validation.valid && draftLineText.trim().length > 0;
          const {
            angleDeg,
            startLeftPx,
            startTopPx,
            fontSizePx,
            minWidthPx: origSpanPx,
            maxWidthPx: maxFieldWidthPx,
            buttonsBelow,
          } = computeInPlaceLineEditorLayout(
            selectedPdfLine,
            scale,
            displayWidth,
            displayHeight
          );
          const bgHex = editBgColors[selectedPdfLine.id] ?? '#ffffff';

          const sharedFontStyle = {
            fontFamily: getCssFontFamily(selectedPdfLine.fontFamily),
            fontSize: `${fontSizePx}px`,
            fontWeight: selectedPdfLine.bold ? 700 : 400,
            fontStyle: selectedPdfLine.italic ? ('italic' as const) : ('normal' as const),
            lineHeight: 1.15,
            padding: '0 2px',
          };

          return (
            <>
              {/* Mask the original PDF.js pixels beneath the line being edited */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-20"
                style={{
                  left: `${Math.max(0, selectedPdfLine.x * displayWidth - 1)}px`,
                  top: `${Math.max(0, selectedPdfLine.y * displayHeight - 1)}px`,
                  width: `${Math.max(4, selectedPdfLine.width * displayWidth) + 2}px`,
                  height: `${Math.max(4, selectedPdfLine.height * displayHeight) + 2}px`,
                  backgroundColor: bgHex,
                }}
              />

              <div
                data-inline-line-editor={selectedPdfLine.id}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  left: `${startLeftPx}px`,
                  top: `${startTopPx}px`,
                  transformOrigin: '0 0',
                  transform: `rotate(${-angleDeg}deg) translateY(-0.82em)`,
                }}
                className="absolute z-30"
              >
                <div
                  className={`inline-flex ${
                    buttonsBelow ? 'flex-col items-end gap-1' : 'flex-row items-center gap-1'
                  }`}
                >
                  <div
                    style={{
                      display: 'inline-grid',
                      minWidth: `${origSpanPx}px`,
                      maxWidth: `${maxFieldWidthPx}px`,
                      backgroundColor: bgHex,
                      boxShadow: '0 0 0 1.5px #FFC233',
                    }}
                    className="rounded-[2px]"
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        gridArea: '1 / 1',
                        ...sharedFontStyle,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        visibility: 'hidden',
                      }}
                    >
                      {draftLineText || ' '}
                    </div>
                    <textarea
                      ref={inlineInputRef}
                      rows={1}
                      cols={1}
                      aria-label="Edit existing PDF line"
                      value={draftLineText}
                      onChange={(e) => setDraftLineText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (canApply) onReplacePdfLine(selectedPdfLine, draftLineText);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          onCancelPdfLine();
                        }
                      }}
                      style={{
                        gridArea: '1 / 1',
                        minWidth: 0,
                        width: '100%',
                        height: '100%',
                        ...sharedFontStyle,
                        color: selectedPdfLine.color,
                        background: 'transparent',
                        margin: 0,
                        border: 0,
                        outline: 'none',
                        resize: 'none',
                        overflow: 'hidden',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-1 rounded bg-white/95 p-0.5 shadow-sm ring-1 ring-[#D4D3EC] dark:bg-[#1B193D]/95 dark:ring-[#343269]">
                    <button
                      type="button"
                      title="Apply"
                      aria-label="Apply"
                      disabled={!canApply}
                      onClick={() => onReplacePdfLine(selectedPdfLine, draftLineText)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#FFC233] text-[#14132E] transition-colors hover:bg-[#FFD05C] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete line"
                      aria-label="Delete line"
                      onClick={() => onDeletePdfLine(selectedPdfLine)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#FEF3F2] text-[#B42318] transition-colors hover:bg-[#FEE4E2] dark:bg-[#2C1628] dark:text-[#FDA29B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {!validation.valid && validation.message && (
                  <p
                    role="alert"
                    className="mt-1 rounded bg-[#FEF3F2] px-1.5 py-0.5 text-[11px] font-medium text-[#B42318] shadow-sm ring-1 ring-[#B42318]/30 dark:bg-[#2C1628] dark:text-[#FDA29B]"
                  >
                    {validation.message}
                  </p>
                )}
              </div>
            </>
          );
        })()}

      {annotations.map((ann) => {
        const isSelected = selectedId === ann.id;
        const isEditing = editingTextId === ann.id;
        const leftPx = ann.x * displayWidth;
        const topPx = ann.y * displayHeight;
        const widthPx = ann.width * displayWidth;

        if (ann.type === 'text') {
          const fontSizePx = ann.fontSizePt * scale;
          return (
            <div
              key={ann.id}
              data-annotation-id={ann.id}
              onPointerDown={(e) => startMove(e, ann)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishInteraction(e, ann)}
              onPointerCancel={(e) => finishInteraction(e, ann)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                textEditSnapshotRef.current = {
                  id: ann.id,
                  snapshot: allAnnotations,
                };
                onSelectAnnotation(ann.id);
                onStartEditingText(ann.id);
              }}
              onClick={(e) => e.stopPropagation()}
              style={{
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: `${widthPx}px`,
                fontFamily: getCssFontFamily(ann.fontFamily),
                fontSize: `${fontSizePx}px`,
                lineHeight: TEXT_LINE_HEIGHT_FACTOR,
                fontWeight: ann.bold ? 700 : 400,
                fontStyle: ann.italic ? 'italic' : 'normal',
                color: ann.color,
              }}
              className={`group absolute touch-none rounded-[2px] transition-shadow ${
                isSelected || isEditing
                  ? 'ring-2 ring-[#2B2A6F] dark:ring-[#FFC233]'
                  : 'hover:ring-1 hover:ring-[#2B2A6F]/50'
              } ${isEditing ? 'cursor-text bg-white/40' : 'cursor-move'}`}
            >
              {isSelected && !isEditing && (
                <div className="absolute -top-9 left-0 z-20 flex items-center gap-1 rounded-lg border border-[#DCDCF0] bg-white px-1 py-0.5 shadow-md">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      textEditSnapshotRef.current = {
                        id: ann.id,
                        snapshot: allAnnotations,
                      };
                      onStartEditingText(ann.id);
                    }}
                    aria-label="Edit text"
                    className="inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(ann.id);
                    }}
                    aria-label="Delete text"
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-[#B42318] hover:bg-[#FEF3F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {isEditing ? (
                <textarea
                  ref={setTextareaEl}
                  aria-label="Edit text annotation"
                  value={ann.text}
                  placeholder="Type text..."
                  rows={1}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const value = e.target.value;
                    onPreviewAnnotations(
                      allAnnotations.map((item) =>
                        item.id === ann.id && item.type === 'text'
                          ? { ...item, text: value }
                          : item
                      )
                    );
                  }}
                  onBlur={() => {
                    onStartEditingText(null);
                    const snap = textEditSnapshotRef.current;
                    textEditSnapshotRef.current = null;
                    if (ann.text.length === 0) {
                      if (snap && snap.snapshot.some((item) => item.id === ann.id)) {
                        onCommitSnapshot(
                          snap.snapshot,
                          latestAllRef.current.filter((item) => item.id !== ann.id)
                        );
                      } else if (snap) {
                        onPreviewAnnotations(snap.snapshot);
                      } else {
                        onPreviewAnnotations(
                          latestAllRef.current.filter((item) => item.id !== ann.id)
                        );
                      }
                      onSelectAnnotation(null);
                      return;
                    }
                    if (snap && snap.id === ann.id) {
                      onCommitSnapshot(snap.snapshot, latestAllRef.current);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.currentTarget.blur();
                    }
                  }}
                  style={{
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    lineHeight: 'inherit',
                    fontWeight: 'inherit',
                    fontStyle: 'inherit',
                    color: 'inherit',
                  }}
                  className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 outline-none placeholder:text-slate-400"
                />
              ) : (
                <div className="min-h-[1.2em] wrap-break-word whitespace-pre-wrap">
                  {ann.text || <span className="opacity-40">Empty text</span>}
                </div>
              )}

              {isSelected && !isEditing && (
                <>
                  {/* Right-edge wrap width handle */}
                  <button
                    type="button"
                    aria-label="Resize text width"
                    onPointerDown={(e) => startResizeTextWidth(e, ann)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={(e) => finishInteraction(e)}
                    onPointerCancel={(e) => finishInteraction(e)}
                    className="absolute top-1/2 -right-3 flex h-7 w-6 -translate-y-1/2 cursor-ew-resize items-center justify-center touch-none"
                  >
                    <span className="h-4 w-1.5 rounded-full border border-[#2B2A6F] bg-[#FFC233]" />
                  </button>

                  {/* Bottom-right proportional font-size handle */}
                  <button
                    type="button"
                    aria-label="Resize text size"
                    onPointerDown={(e) => startResizeTextScale(e, ann)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={(e) => finishInteraction(e)}
                    onPointerCancel={(e) => finishInteraction(e)}
                    className="absolute -right-3 -bottom-3 flex h-7 w-7 cursor-nwse-resize items-center justify-center touch-none"
                  >
                    <span className="h-3 w-3 rounded-xs border border-[#2B2A6F] bg-[#FFC233]" />
                  </button>
                </>
              )}
            </div>
          );
        }

        const heightPx = ann.height * displayHeight;
        return (
          <div
            key={ann.id}
            data-annotation-id={ann.id}
            onPointerDown={(e) => startMove(e, ann)}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishInteraction(e, ann)}
            onPointerCancel={(e) => finishInteraction(e, ann)}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${leftPx}px`,
              top: `${topPx}px`,
              width: `${widthPx}px`,
              height: `${heightPx}px`,
            }}
            className={`absolute cursor-move touch-none rounded-[2px] ${
              isSelected
                ? 'ring-2 ring-[#2B2A6F] dark:ring-[#FFC233]'
                : 'hover:ring-1 hover:ring-[#2B2A6F]/50'
            }`}
          >
            <img
              src={ann.imageDataUrl}
              alt="Signature"
              draggable={false}
              className="pointer-events-none block h-full w-full object-fill"
            />

            {isSelected && (
              <>
                <div className="absolute -top-9 right-0 z-20 flex items-center gap-1 rounded-lg border border-[#DCDCF0] bg-white px-1 py-0.5 shadow-md">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(ann.id);
                    }}
                    aria-label="Delete signature"
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-[#B42318] hover:bg-[#FEF3F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                  const posClass =
                    corner === 'nw'
                      ? '-top-3 -left-3 cursor-nwse-resize'
                      : corner === 'ne'
                        ? '-top-3 -right-3 cursor-nesw-resize'
                        : corner === 'sw'
                          ? '-bottom-3 -left-3 cursor-nesw-resize'
                          : '-right-3 -bottom-3 cursor-nwse-resize';

                  return (
                    <button
                      key={corner}
                      type="button"
                      aria-label={`Resize signature ${corner}`}
                      onPointerDown={(e) => startResizeSignature(e, ann, corner)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={(e) => finishInteraction(e)}
                      onPointerCancel={(e) => finishInteraction(e)}
                      className={`absolute flex h-7 w-7 items-center justify-center touch-none ${posClass}`}
                    >
                      <span className="h-3 w-3 rounded-xs border border-[#2B2A6F] bg-[#FFC233]" />
                    </button>
                  );
                })}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
