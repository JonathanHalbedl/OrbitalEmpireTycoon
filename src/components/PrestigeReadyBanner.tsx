import React from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { formatNumber } from '../game/format';
import { DerivedStats, GameState } from '../game/types';

interface PrestigeReadyBannerProps {
  gameState: GameState;
  derived: DerivedStats;
  onOpenPrestige: () => void;
  compact?: boolean;
}

/** Pure Quantum-Core projection helper (no Prestige Ranks or passive core bonus) */
export function computeProjectedPrestigeStats(_gameState: GameState, derived: DerivedStats) {
  return {
    gainedCores: derived.nextPrestigeCores,
  };
}

export const PrestigeReadyBanner: React.FC<PrestigeReadyBannerProps> = ({
  derived,
  onOpenPrestige,
  compact = false,
}) => {
  const gainedCores = derived.nextPrestigeCores;
  if (gainedCores < 2) return null;

  const bd = derived.coreBreakdown;

  return (
    <button
      type="button"
      onClick={onOpenPrestige}
      className={`w-full text-left rounded-2xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-[#18202B] to-emerald-500/15 active:scale-[0.985] transition-transform cursor-pointer ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-300 leading-tight truncate">
              Prestige bereit
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-mono-nums text-[#E8EEF5] leading-tight">
              <span className="text-emerald-400 font-semibold">
                +{formatNumber(gainedCores, 0)} Kerne
              </span>
              {bd.enduranceCores > 0 && (
                <span className="text-sky-300 text-[10px]">
                  (Zeit +{bd.enduranceCores})
                </span>
              )}
              <span className="text-[#64748B]">·</span>
              <span className="text-[#94A3B8] font-sans">für Skill-Tree</span>
            </div>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500 text-[#090C10] text-xs font-bold whitespace-nowrap">
          <span>Öffnen</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </div>
      </div>
    </button>
  );
};
