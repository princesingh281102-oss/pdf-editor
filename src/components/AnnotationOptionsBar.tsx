import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bold,
  Check,
  Italic,
  Loader2,
  PenLine,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FONT_OPTIONS, getFontMeta } from '../pdf/fonts';
import {
  TEXT_COLOR_SWATCHES,
  TEXT_SIZE_PRESETS,
  type DetectedPdfLine,
  type EditorTool,
  type PageAnnotation,
  type PdfTextEdit,
  type SignatureAsset,
  type TextFontFamily,
  type TextStyleConfig,
} from '../types/annotations';
import { validateLatinText } from '../utils/latinValidation';

interface AnnotationOptionsBarProps {
  activeTool: EditorTool;
  selectedAnnotation: PageAnnotation | null;
  textDefaults: TextStyleConfig;
  pendingSignature: SignatureAsset | null;
  isFontLoading: boolean;
  selectedPdfLine: DetectedPdfLine | null;
  selectedPdfLineEdit: PdfTextEdit | null;
  currentPageHasDetectedText: boolean | null;
  onUpdateTextStyle: (patch: Partial<TextStyleConfig>) => void;
  onOpenSignatureModal: () => void;
  onDeleteSelected: () => void;
  onReplacePdfLine: (line: DetectedPdfLine, newText: string) => void;
  onDeletePdfLine: (line: DetectedPdfLine) => void;
  onRevertPdfLine: (lineId: string) => void;
}

export function AnnotationOptionsBar({
  activeTool,
  selectedAnnotation,
  textDefaults,
  pendingSignature,
  isFontLoading,
  selectedPdfLine,
  selectedPdfLineEdit,
  currentPageHasDetectedText,
  onUpdateTextStyle,
  onOpenSignatureModal,
  onDeleteSelected,
  onReplacePdfLine,
  onDeletePdfLine,
  onRevertPdfLine,
}: AnnotationOptionsBarProps) {
  const [draftLineText, setDraftLineText] = useState('');

  useEffect(() => {
    if (!selectedPdfLine) {
      setDraftLineText('');
      return;
    }
    if (selectedPdfLineEdit?.action === 'replace') {
      setDraftLineText(selectedPdfLineEdit.replacementText);
    } else {
      setDraftLineText(selectedPdfLine.text);
    }
  }, [selectedPdfLine, selectedPdfLineEdit]);

  const showTextControls =
    selectedAnnotation?.type === 'text' ||
    (activeTool === 'text' && selectedAnnotation === null);

  const showSignatureControls =
    selectedAnnotation?.type === 'signature' ||
    (activeTool === 'signature' && pendingSignature !== null);

  const showEditTextControls = activeTool === 'edit-text';

  if (!showTextControls && !showSignatureControls && !showEditTextControls) {
    return null;
  }

  if (showEditTextControls) {
    const validation =
      draftLineText.length > 0 ? validateLatinText(draftLineText) : { valid: true, message: null };

    return (
      <div className="shrink-0 border-b border-[#E2E1F4] bg-white/90 px-3 py-1.5 text-xs text-[#2B2A6F] transition-colors sm:px-6 dark:border-[#24224F] dark:bg-[#1B193D] dark:text-[#F4F4FC]">
        {selectedPdfLine ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F4FC] px-2.5 py-1.5 font-medium text-[#2B2A6F] dark:bg-[#14132E] dark:text-[#D5D4F0]"
                title={`Detected font: ${selectedPdfLine.detectedFontName}`}
              >
                <span
                  className="inline-block h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: selectedPdfLine.color }}
                />
                <span>
                  {selectedPdfLine.fontFamily} {selectedPdfLine.fontSizePt}pt
                </span>
              </span>

              <input
                type="text"
                aria-label="Edit existing PDF line"
                value={draftLineText}
                onChange={(e) => setDraftLineText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && validation.valid && draftLineText.trim().length > 0) {
                    onReplacePdfLine(selectedPdfLine, draftLineText);
                  }
                }}
                className="min-h-11 min-w-[180px] flex-1 rounded-lg border border-[#D4D3EC] bg-white px-3 text-xs font-medium text-[#14132E] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:text-sm dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
              />

              <button
                type="button"
                disabled={!validation.valid || draftLineText.trim().length === 0}
                onClick={() => onReplacePdfLine(selectedPdfLine, draftLineText)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#FFC233] px-3.5 text-xs font-bold text-[#14132E] transition-colors hover:bg-[#FFD05C] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check className="h-4 w-4" />
                <span>Replace</span>
              </button>

              <button
                type="button"
                onClick={() => onDeletePdfLine(selectedPdfLine)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#912018] hover:bg-[#FEE4E2] dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B]"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete line</span>
              </button>

              {selectedPdfLineEdit && (
                <button
                  type="button"
                  onClick={() => onRevertPdfLine(selectedPdfLine.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D4D3EC] bg-white px-3 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#343269] dark:bg-[#14132E] dark:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Revert</span>
                </button>
              )}
            </div>

            {!validation.valid && validation.message && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-2.5 py-1.5 text-xs text-[#7A271A] dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{validation.message}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-11 items-center justify-between gap-2">
            {currentPageHasDetectedText === false ? (
              <span className="font-medium text-[#B42318] dark:text-[#FDA29B]">
                No selectable text found on this page (it may be a scanned image or vector paths).
              </span>
            ) : (
              <span className="font-medium">
                Click any existing text line on the page to delete or replace it
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  if (showTextControls) {
    const activeStyle: TextStyleConfig =
      selectedAnnotation?.type === 'text'
        ? {
            fontFamily: selectedAnnotation.fontFamily,
            fontSizePt: selectedAnnotation.fontSizePt,
            color: selectedAnnotation.color,
            bold: selectedAnnotation.bold,
            italic: selectedAnnotation.italic,
          }
        : textDefaults;

    const fontMeta = getFontMeta(activeStyle.fontFamily);
    const standardFonts = FONT_OPTIONS.filter((f) => f.kind === 'standard');
    const customFonts = FONT_OPTIONS.filter((f) => f.kind === 'custom');

    const textValidation =
      selectedAnnotation?.type === 'text' && selectedAnnotation.text.length > 0
        ? validateLatinText(selectedAnnotation.text)
        : null;

    return (
      <div className="shrink-0 border-b border-[#E2E1F4] bg-white/90 px-3 py-1.5 text-xs text-[#2B2A6F] transition-colors sm:px-6 dark:border-[#24224F] dark:bg-[#1B193D] dark:text-[#F4F4FC]">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
          {/* Font family */}
          <select
            aria-label="Text font"
            value={activeStyle.fontFamily}
            onChange={(e) =>
              onUpdateTextStyle({ fontFamily: e.target.value as TextFontFamily })
            }
            className="rounded-lg border border-[#D4D3EC] bg-white px-2.5 py-3 text-xs leading-5 font-semibold text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
          >
            <optgroup label="Standard PDF Fonts">
              {standardFonts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Bundled Fonts">
              {customFonts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          </select>

          {/* Font size */}
          <select
            aria-label="Text size"
            value={String(activeStyle.fontSizePt)}
            onChange={(e) =>
              onUpdateTextStyle({ fontSizePt: Number(e.target.value) })
            }
            className="rounded-lg border border-[#D4D3EC] bg-white px-2 py-3 text-xs leading-5 font-semibold text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
          >
            {!TEXT_SIZE_PRESETS.includes(activeStyle.fontSizePt) && (
              <option value={String(activeStyle.fontSizePt)}>
                {activeStyle.fontSizePt}pt
              </option>
            )}
            {TEXT_SIZE_PRESETS.map((sz) => (
              <option key={sz} value={String(sz)}>
                {sz}pt
              </option>
            ))}
          </select>

          {/* Bold & Italic (hidden when the chosen font does not provide them) */}
          {fontMeta.supportsBold && (
            <button
              type="button"
              onClick={() => onUpdateTextStyle({ bold: !activeStyle.bold })}
              aria-label="Bold"
              aria-pressed={activeStyle.bold}
              title="Bold"
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#2B2A6F] dark:focus-visible:outline-[#FFC233] ${
                activeStyle.bold
                  ? 'border-[#FFC233] bg-[#FFC233] text-[#14132E]'
                  : 'border-[#D4D3EC] bg-white text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:hover:bg-white/10'
              }`}
            >
              <Bold className="h-4 w-4" />
            </button>
          )}

          {fontMeta.supportsItalic && (
            <button
              type="button"
              onClick={() => onUpdateTextStyle({ italic: !activeStyle.italic })}
              aria-label="Italic"
              aria-pressed={activeStyle.italic}
              title="Italic"
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#2B2A6F] dark:focus-visible:outline-[#FFC233] ${
                activeStyle.italic
                  ? 'border-[#FFC233] bg-[#FFC233] text-[#14132E]'
                  : 'border-[#D4D3EC] bg-white text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:hover:bg-white/10'
              }`}
            >
              <Italic className="h-4 w-4" />
            </button>
          )}

          {/* Color swatches */}
          <div className="flex items-center gap-1.5 px-1" role="group" aria-label="Text color">
            {TEXT_COLOR_SWATCHES.map((swatch) => {
              const selected =
                activeStyle.color.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onUpdateTextStyle({ color: swatch })}
                  aria-label={`Color ${swatch}`}
                  aria-pressed={selected}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    selected
                      ? 'scale-110 border-[#FFC233]'
                      : 'border-[#D4D3EC] dark:border-[#4B498A]'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              );
            })}

            <label
              title="Custom text color"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-[#D4D3EC] bg-white px-1.5 dark:border-[#343269] dark:bg-[#14132E]"
            >
              <input
                type="color"
                aria-label="Custom text color"
                value={activeStyle.color}
                onChange={(e) => onUpdateTextStyle({ color: e.target.value })}
                className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>

          {isFontLoading && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4C4B76] dark:text-[#C8C7E8]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Loading font...</span>
            </span>
          )}

          {selectedAnnotation?.type === 'text' ? (
            <button
              type="button"
              onClick={onDeleteSelected}
              aria-label="Delete selected text"
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#912018] hover:bg-[#FEE4E2] dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          ) : (
            <span className="ml-auto text-xs text-[#6B6A94] dark:text-[#C8C7E8]">
              Click on a page to type
            </span>
          )}
        </div>

        {textValidation && !textValidation.valid && textValidation.message && (
          <div
            role="alert"
            className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-2.5 py-1.5 text-xs text-[#7A271A] dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{textValidation.message}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E2E1F4] bg-white/90 px-3 py-1.5 text-xs text-[#2B2A6F] transition-colors sm:px-6 dark:border-[#24224F] dark:bg-[#1B193D] dark:text-[#F4F4FC]">
      {selectedAnnotation?.type === 'signature' ? (
        <>
          <span className="font-medium">
            Drag to move or use corner handles to resize signature
          </span>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label="Delete selected signature"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#912018] hover:bg-[#FEE4E2] dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </button>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2.5">
            {pendingSignature && (
              <div className="flex h-8 w-20 items-center justify-center rounded border border-[#D4D3EC] bg-white p-1">
                <img
                  src={pendingSignature.imageDataUrl}
                  alt="Signature ready to place"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <span className="font-medium">Click on any page to place signature</span>
          </div>
          <button
            type="button"
            onClick={onOpenSignatureModal}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D4D3EC] bg-white px-3 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#343269] dark:bg-[#14132E] dark:text-white"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Change signature</span>
          </button>
        </>
      )}
    </div>
  );
}
