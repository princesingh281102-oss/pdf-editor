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
      className={`flex items-center gap-2.5 border-b px-3 py-1.5 text-xs sm:px-6 sm:text-sm ${
        isError
          ? 'border-[#B42318]/30 bg-[#FEF3F2] text-[#7A271A] dark:border-[#F97066]/35 dark:bg-[#2C1628] dark:text-[#FDA29B]'
          : 'border-[#FFC233]/50 bg-[#FFF8E5] text-[#5C4100] dark:border-[#FFC233]/40 dark:bg-[#2A231D] dark:text-[#FFE08A]'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-[#B42318] dark:text-[#FDA29B]" />
      ) : (
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#B57B00] dark:text-[#FFC233]" />
      )}
      <p className="min-w-0 flex-1">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] dark:hover:bg-white/10 dark:focus-visible:outline-[#FFC233]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
