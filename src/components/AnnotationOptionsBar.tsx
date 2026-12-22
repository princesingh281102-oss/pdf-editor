import {
  AlertCircle,
  Bold,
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
import { validateEditableText } from '../utils/latinValidation';

interface AnnotationOptionsBarProps {
  activeTool: EditorTool;
  selectedAnnotation: PageAnnotation | null;
  textDefaults: TextStyleConfig;
  pendingSignature: SignatureAsset | null;
  isFontLoading: boolean;
  isLoadingMuPdf: boolean;
  muPdfLoadError: string | null;
  selectedPdfLine: DetectedPdfLine | null;
  selectedPdfLineEdit: PdfTextEdit | null;
  currentPageHasDetectedText: boolean | null;
  onUpdateTextStyle: (patch: Partial<TextStyleConfig>) => void;
  onOpenSignatureModal: () => void;
  onDeleteSelected: () => void;
  onRevertPdfLine: (lineId: string) => void;
}

export function hasActiveOptionsBar(
  activeTool: EditorTool,
  selectedAnnotation: PageAnnotation | null,
  pendingSignature: SignatureAsset | null
): boolean {
  const showTextControls =
    selectedAnnotation?.type === 'text' ||
    (activeTool === 'text' && selectedAnnotation === null);
  const showSignatureControls =
    selectedAnnotation?.type === 'signature' ||
    (activeTool === 'signature' && pendingSignature !== null);
  const showEditTextControls = activeTool === 'edit-text';

  return showTextControls || showSignatureControls || showEditTextControls;
}

const STRIP_BASE_CLASS =
  'kagaz-options-strip-enter order-2 z-20 mx-2.5 mb-1.5 max-w-full shrink-0 rounded-2xl border border-[#DCDCF0] bg-white/95 px-2.5 py-1.5 text-xs text-[#2B2A6F] shadow-[0_8px_24px_rgba(20,19,46,0.12)] backdrop-blur-md transition-colors sm:order-1 sm:mx-4 sm:mt-3 sm:mb-0 sm:w-fit sm:max-w-[calc(100%-2rem)] sm:self-center sm:px-3.5 sm:py-1.5 dark:border-[#343269] dark:bg-[#19173A]/95 dark:text-[#F4F4FC] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)]';

export function AnnotationOptionsBar({
  activeTool,
  selectedAnnotation,
  textDefaults,
  pendingSignature,
  isFontLoading,
  isLoadingMuPdf,
  muPdfLoadError,
  selectedPdfLine,
  selectedPdfLineEdit,
  currentPageHasDetectedText,
  onUpdateTextStyle,
  onOpenSignatureModal,
  onDeleteSelected,
  onRevertPdfLine,
}: AnnotationOptionsBarProps) {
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
    return (
      <div className={STRIP_BASE_CLASS} role="region" aria-label="Edit text options">
        {isLoadingMuPdf ? (
          <div className="flex min-h-9 items-center gap-2 font-medium" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#2B2A6F] dark:text-[#FFC233]" />
            <span>Loading editor…</span>
          </div>
        ) : muPdfLoadError ? (
          <div
            role="alert"
            className="flex min-h-9 items-center gap-2 font-medium text-[#B42318] dark:text-[#FDA29B]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{muPdfLoadError}</span>
          </div>
        ) : selectedPdfLine ? (
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F4FC] px-2.5 py-1 font-medium text-[#2B2A6F] dark:bg-[#14132E] dark:text-[#D5D4F0]"
                title={`Detected font: ${selectedPdfLine.detectedFontName}`}
              >
                <span
                  className="inline-block h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: selectedPdfLine.color }}
                />
                <span>
                  {selectedPdfLine.fontFamily}
                  {selectedPdfLine.bold ? ' Bold' : ''}
                  {selectedPdfLine.italic ? ' Italic' : ''} {selectedPdfLine.fontSizePt}pt
                </span>
              </span>
              <span className="text-[#56558F] dark:text-[#C5C4E8]">
                Press Enter to apply, Esc to cancel
              </span>
            </div>

            {selectedPdfLineEdit && (
              <button
                type="button"
                onClick={() => onRevertPdfLine(selectedPdfLine.id)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#D4D3EC] bg-white px-3 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-8 dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Revert</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex min-h-9 items-center justify-between gap-2">
            {currentPageHasDetectedText === false ? (
              <span className="font-medium text-[#B42318] dark:text-[#FDA29B]">
                No selectable text found on this page (it may be a scanned image or vector paths).
              </span>
            ) : (
              <span className="font-medium">Click a line to edit it</span>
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
        ? validateEditableText(selectedAnnotation.text, {
            fontFamily: selectedAnnotation.fontFamily,
            bold: selectedAnnotation.bold,
            italic: selectedAnnotation.italic,
          })
        : null;

    return (
      <div className={STRIP_BASE_CLASS} role="region" aria-label="Text tool options">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Font family */}
          <select
            aria-label="Text font"
            value={activeStyle.fontFamily}
            onChange={(e) =>
              onUpdateTextStyle({ fontFamily: e.target.value as TextFontFamily })
            }
            className="min-h-11 rounded-lg border border-[#D4D3EC] bg-white px-2.5 py-1.5 text-xs leading-5 font-semibold text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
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
            className="min-h-11 rounded-lg border border-[#D4D3EC] bg-white px-2 py-1.5 text-xs leading-5 font-semibold text-[#2B2A6F] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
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
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 sm:min-w-9 dark:focus-visible:outline-[#FFC233] ${
                activeStyle.bold
                  ? 'border-[#FFC233] bg-[#FFC233] text-[#2B2A6F]'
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
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 sm:min-w-9 dark:focus-visible:outline-[#FFC233] ${
                activeStyle.italic
                  ? 'border-[#FFC233] bg-[#FFC233] text-[#2B2A6F]'
                  : 'border-[#D4D3EC] bg-white text-[#2B2A6F] hover:bg-[#F4F4FC] dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:hover:bg-white/10'
              }`}
            >
              <Italic className="h-4 w-4" />
            </button>
          )}

          {/* Color swatches */}
          <div className="flex flex-wrap items-center gap-1.5 px-0.5" role="group" aria-label="Text color">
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
                  className={`h-7 w-7 rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:focus-visible:outline-[#FFC233] ${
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
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-[#D4D3EC] bg-white px-1 sm:min-h-9 sm:min-w-9 dark:border-[#343269] dark:bg-[#14132E]"
            >
              <input
                type="color"
                aria-label="Custom text color"
                value={activeStyle.color}
                onChange={(e) => onUpdateTextStyle({ color: e.target.value })}
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>

          {isFontLoading && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4C4B76] dark:text-[#C8C7E8]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Loading font...</span>
            </span>
          )}

          {selectedAnnotation?.type === 'text' && (
            <button
              type="button"
              onClick={onDeleteSelected}
              aria-label="Delete selected text"
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#912018] hover:bg-[#FEE4E2] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B] dark:focus-visible:outline-[#FFC233]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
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
    <div className={STRIP_BASE_CLASS} role="region" aria-label="Signature tool options">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {selectedAnnotation?.type === 'signature' ? (
          <>
            <span className="font-medium">
              Drag to move or use corner handles to resize signature
            </span>
            <button
              type="button"
              onClick={onDeleteSelected}
              aria-label="Delete selected signature"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#912018] hover:bg-[#FEE4E2] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:border-[#F97066]/40 dark:bg-[#2C1628] dark:text-[#FDA29B] dark:focus-visible:outline-[#FFC233]"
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
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D4D3EC] bg-white px-3 text-xs font-semibold text-[#2B2A6F] hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-[#2B2A6F] sm:min-h-9 dark:border-[#343269] dark:bg-[#14132E] dark:text-white dark:focus-visible:outline-[#FFC233]"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>Change signature</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
