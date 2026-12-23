import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface GameDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  accentHex?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Centered frosted modal popup closed via the top-right X button (or Escape / backdrop tap) */
export const GameDrawer: React.FC<GameDrawerProps> = ({
  open,
  title,
  subtitle,
  accentHex = '#F59E0B',
  onClose,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[3px] animate-backdrop-in cursor-pointer"
        onClick={onClose}
      />

      {/* Centered frosted popup modal */}
      <div className="relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col rounded-[24px] bg-[#0F151E]/95 backdrop-blur-2xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.78)] animate-modal-pop overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <h2
              className="font-display text-[22px] font-bold tracking-wide leading-none truncate"
              style={{ color: accentHex }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-[#94A3B8] mt-1 leading-none truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[#F1F5F9] hover:bg-white/20 active:scale-90 transition-all cursor-pointer shrink-0"
            aria-label="Fenster schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Modal Body (touch-optimized with gentle scroll-snap so cards stay intact) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y snap-y snap-proximity deck-scroll px-3 py-2.5 pb-3">
          {children}
        </div>
      </div>
    </div>
  );
};
