import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = 'max-w-xl',
}) => {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#DDE5DC] bg-white p-6 shadow-xl dark:border-[#243B2F] dark:bg-[#13211A]',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DDE5DC] pb-4 dark:border-[#243B2F]">
          <div>
            <h2
              id="dialog-title"
              className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#52665A] hover:bg-[#F1F5F0] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:bg-[#1A2D23] dark:hover:text-[#F2F5F0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'animate-pulse rounded-lg bg-[#E6ECE5] dark:bg-[#1E3328]',
      className
    )}
  />
);
