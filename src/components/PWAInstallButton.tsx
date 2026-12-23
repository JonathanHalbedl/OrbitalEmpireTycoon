import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  return (
    <>
      <button
        onClick={() => {
          if (isInstallable) {
            install();
          } else {
            setShowIOSGuide(true);
          }
        }}
        className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#364458] bg-[#1C242F] text-[#E8EEF5] text-sm font-medium hover:border-amber-500/60 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 text-amber-400 shrink-0" />
        <span>{isIOS ? 'Auf iPhone installieren' : 'App installieren'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#151B23] border border-[#2A3442] p-5 text-[#E8EEF5]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-2xl font-bold tracking-wide">
                Auf dem Home-Bildschirm
              </h3>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1C242F] cursor-pointer"
                aria-label="Schließen"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
              Installiere <strong className="text-[#E8EEF5]">Orbital Tycoon</strong> für echtes Vollbild-Gefühl ohne Browser-Leiste:
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#10151C] border border-[#252F3D]">
                <Share className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  1. Tippe in Safari unten auf das <strong className="text-white">Teilen</strong>-Symbol.
                </span>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#10151C] border border-[#252F3D]">
                <PlusSquare className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  2. Wähle <strong className="text-white">Zum Home-Bildschirm</strong> und bestätige mit Hinzufügen.
                </span>
              </div>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-lg bg-amber-500 text-[#090C10] font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Verstanden
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-[76px] lg:bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#1C242F] border border-amber-500/60 text-amber-300 text-xs font-medium whitespace-nowrap shadow-lg">
      Offline-Modus aktiv · Fortschritt wird lokal gespeichert
    </div>
  );
};
