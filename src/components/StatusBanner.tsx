import { AlertTriangle, AlertCircle, X } from 'lucide-react';

interface StatusBannerProps {
  variant: 'warning' | 'error';
  message: string;
  onDismiss: () => void;
}

export function StatusBanner({ variant, message, onDismiss }: StatusBannerProps) {
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-center gap-2.5 border-b px-3 py-2 text-xs sm:px-4 sm:text-sm ${
        isError
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
      ) : (
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
      )}
      <p className="min-w-0 flex-1">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
          isError ? 'hover:bg-red-100' : 'hover:bg-amber-100'
        }`}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
