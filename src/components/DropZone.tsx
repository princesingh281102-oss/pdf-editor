import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, FileUp, Loader2 } from 'lucide-react';

interface DropZoneProps {
  isLoading: boolean;
  error: string | null;
  onFileSelected: (file: File) => void;
  onDismissError: () => void;
}

function getNextStepHint(errorMessage: string): string {
  if (/password/i.test(errorMessage)) {
    return 'Try unlocking the PDF in a viewer or saving an unencrypted copy, then open it again.';
  }
  if (/empty/i.test(errorMessage)) {
    return 'Try choosing another PDF file that contains at least one page.';
  }
  if (/not a pdf/i.test(errorMessage)) {
    return 'Try selecting a file with a .pdf extension.';
  }
  if (/damaged|invalid|header/i.test(errorMessage)) {
    return 'Try re-downloading the PDF or exporting a fresh copy from the original app.';
  }
  return 'Try opening a different PDF file or refreshing the page.';
}

export function DropZone({
  isLoading,
  error,
  onFileSelected,
  onDismissError,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="flex min-h-full flex-col bg-[#E9ECEF] text-[#17212B]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Slim header */}
      <header className="shrink-0 border-b border-[#D2D8DE] bg-[#E9ECEF]">
        <div className="mx-auto flex h-12 max-w-5xl items-center px-4 sm:px-6">
          <span className="text-sm font-semibold tracking-tight text-[#17212B]">
            LocalPDF
          </span>
        </div>
      </header>

      {/* Main landing area */}
      <main className="flex flex-1 items-center">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 sm:py-8">
          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-2 md:gap-12">
            {/* Left column: headline & honest Phase 1 scope */}
            <div>
              {/* Phase 2 headline once editing works: "Edit PDFs without uploading them" */}
              <h1 className="text-2xl leading-tight font-semibold tracking-tight text-[#17212B] sm:text-4xl">
                View PDFs without uploading them
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#17212B]/80 sm:mt-3 sm:text-base">
                Open, zoom, and browse multi-page PDFs directly in your browser, or
                download an untouched copy.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-[4px] border border-[#B42318]/40 bg-[#FFFFFF] p-3 text-xs leading-relaxed text-[#17212B] sm:text-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#912018]">
                      What happened: {error}
                    </p>
                    <p className="mt-1 text-[#17212B]/80">
                      Next step: {getNextStepHint(error)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissError}
                    className="shrink-0 rounded-[4px] px-2 py-1 text-xs font-medium text-[#17212B]/70 hover:bg-[#E9ECEF] hover:text-[#17212B]"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            {/* Right column: sheet of paper on a desk */}
            <div className="relative rounded-[2px] border border-[#C6CED6] bg-[#FFFFFF] p-3 sm:p-4">
              {/* Crisp folded paper corner */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute -top-px -right-px h-6 w-6"
              >
                <polygon points="0,0 24,0 24,24" fill="#E9ECEF" />
                <polygon
                  points="0,0 0,24 24,24"
                  fill="#F3F5F7"
                  stroke="#C6CED6"
                  strokeWidth="1"
                />
              </svg>

              <div
                className={`flex flex-col items-center justify-center rounded-[2px] border border-dashed px-5 py-6 text-center transition-colors sm:px-8 sm:py-10 ${
                  isDragging
                    ? 'border-[#0B6E4F] bg-[#0B6E4F]/5'
                    : 'border-[#CBD3DA] bg-[#FFFFFF]'
                }`}
              >
                <div className="mb-3 text-[#0B6E4F]">
                  {isLoading ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : (
                    <FileUp className="h-7 w-7" />
                  )}
                </div>

                <p className="text-sm font-medium text-[#17212B] sm:text-base">
                  {isLoading
                    ? 'Opening PDF...'
                    : isDragging
                      ? 'Drop your PDF to open it'
                      : 'Drop a PDF on this sheet'}
                </p>

                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleInputChange}
                  className="sr-only"
                  aria-label="Choose a PDF file"
                  disabled={isLoading}
                />

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => inputRef.current?.click()}
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[4px] bg-[#0B6E4F] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#09583F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? 'Loading...' : 'Open PDF'}
                </button>

                <p className="mt-3 text-xs text-[#17212B]/70">
                  Files stay on your device and are never uploaded.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
