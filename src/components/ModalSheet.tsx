import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="fixed inset-0 bg-[#231914]/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E8DFD3] animate-slide-up overflow-hidden">
        {/* Drag handle indicator for mobile feel */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#D9CEC0]" />
        </div>

        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3.5 border-b border-[#E8DFD3] bg-[#FAF7F2]">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#231914] leading-snug truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#73635A] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center bg-[#F3ECE2] text-[#73635A] hover:text-[#231914] active:scale-95 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 pb-safe border-t border-[#E8DFD3] bg-white/95 backdrop-blur-sm">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
