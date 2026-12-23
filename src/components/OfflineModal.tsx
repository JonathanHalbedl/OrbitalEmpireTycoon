import React from 'react';
import { Clock } from 'lucide-react';
import { formatDuration, formatInt, formatNumber } from '../game/format';
import { OfflineReport } from '../game/types';

interface OfflineModalProps {
  report: OfflineReport;
  crystals: number;
  onClaim: (doubled: boolean) => void;
}

export const OfflineModal: React.FC<OfflineModalProps> = ({ report, crystals, onClaim }) => {
  const doubleCost = 15;
  const canDouble = crystals >= doubleCost;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-xl bg-[#151B23] border border-[#364458] p-5 text-[#E8EEF5]">
        <div className="flex items-center gap-2.5 text-amber-400">
          <Clock className="w-5 h-5" />
          <h2 className="font-display text-2xl font-bold tracking-wide">Willkommen zurück</h2>
        </div>
        <p className="mt-1.5 text-sm text-[#94A3B8]">
          Deine Flotte hat während deiner Abwesenheit weitergearbeitet ({formatDuration(report.cappedSeconds)} gewertet).
        </p>

        <div className="mt-4 divide-y divide-[#252F3D] rounded-lg bg-[#10151C] border border-[#252F3D] text-sm">
          <div className="px-3.5 py-2.5 flex justify-between">
            <span className="text-[#94A3B8]">Credits verdient</span>
            <span className="font-mono-nums font-bold text-amber-400">
              +{formatNumber(report.creditsEarned)}
            </span>
          </div>
          {report.crystalsEarned > 0 && (
            <div className="px-3.5 py-2.5 flex justify-between">
              <span className="text-[#94A3B8]">Quantenkristalle</span>
              <span className="font-mono-nums font-bold text-sky-400">
                +{formatInt(report.crystalsEarned)}
              </span>
            </div>
          )}
          <div className="px-3.5 py-2.5 flex justify-between">
            <span className="text-[#94A3B8]">Zerstörte Blöcke</span>
            <span className="font-mono-nums font-semibold text-[#E8EEF5]">
              {formatInt(report.blocksCleared)}
            </span>
          </div>
          {report.levelsGained > 0 && (
            <div className="px-3.5 py-2.5 flex justify-between">
              <span className="text-[#94A3B8]">Neue Level</span>
              <span className="font-mono-nums font-semibold text-emerald-400">
                +{report.levelsGained} Level
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-2">
          <button
            onClick={() => onClaim(false)}
            className="w-full min-h-[44px] rounded-lg bg-amber-500 text-[#090C10] text-sm font-semibold hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Abholen
          </button>
          <button
            disabled={!canDouble}
            onClick={() => onClaim(true)}
            className="w-full min-h-[42px] rounded-lg border border-sky-500/50 bg-sky-500/10 text-sky-300 text-xs font-semibold hover:bg-sky-500/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            2× Ertrag abholen ({doubleCost} Kristalle)
          </button>
        </div>
      </div>
    </div>
  );
};
