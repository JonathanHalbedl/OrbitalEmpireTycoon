import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { getPrestigeRankDef } from '../game/catalog';
import { formatNumber } from '../game/format';
import { DerivedStats, GameState } from '../game/types';

interface HeaderHUDProps {
  gameState: GameState;
  derived: DerivedStats;
  isSignedIn: boolean;
  syncBusy: boolean;
  onLogoTap: () => void;
  onOpenAccount: () => void;
}

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  gameState,
  derived,
  isSignedIn,
  syncBusy,
  onLogoTap,
  onOpenAccount,
}) => {
  const rankDef = getPrestigeRankDef(gameState.prestigeRank);

  return (
    <header className="shrink-0 z-30 pt-safe bg-[#0B0F14]/92 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 h-[54px] flex items-center justify-between gap-2.5">
        {/* Brand Wordmark (7 quick taps unlock secret Cheat Menu) */}
        <button
          type="button"
          onClick={onLogoTap}
          className="flex items-center gap-2 shrink-0 text-left focus:outline-none select-none cursor-pointer"
          aria-label="Orbital Tycoon"
        >
          <img
            src={`${import.meta.env.BASE_URL}src/assets/images/orbital_tycoon_icon_1798014958923.jpg`}
            alt="Orbital Tycoon"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-[10px] object-cover border border-white/15 shrink-0"
          />
          <div className="leading-tight whitespace-nowrap">
            <div className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#E8EEF5] leading-none">
              Orbital Tycoon
            </div>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[#8B98AB] mt-0.5 leading-none">
              <span style={{ color: rankDef.accentHex }} className="font-semibold">
                Rang {rankDef.rank}
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">{rankDef.title}</span>
            </div>
          </div>
        </button>

        {/* Clean iPhone-friendly Auto Drill Galaxy Currency Strip */}
        <div className="flex items-center gap-2.5 sm:gap-5 min-w-0">
          <div className="text-right shrink-0">
            <div className="font-mono-nums text-[14px] sm:text-base font-bold text-amber-400 leading-none">
              {formatNumber(gameState.credits)}
            </div>
            <div className="font-mono-nums text-[9px] sm:text-[10px] text-[#8B98AB] mt-0.5 leading-none">
              {formatNumber(derived.totalDps)} DPS
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono-nums text-[14px] sm:text-base font-bold text-sky-400 leading-none">
              {formatNumber(gameState.quantumCrystals, 0)}
            </div>
            <div className="font-mono-nums text-[9px] sm:text-[10px] text-[#8B98AB] mt-0.5 leading-none">
              Krist.
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono-nums text-[14px] sm:text-base font-bold text-emerald-400 leading-none">
              {formatNumber(gameState.quantumCores, 0)}
            </div>
            <div className="text-[9px] sm:text-[10px] text-[#8B98AB] mt-0.5 leading-none">
              Kerne
            </div>
          </div>
        </div>

        {/* Cloud / Auth trigger */}
        <button
          onClick={onOpenAccount}
          className={`flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-xl border text-xs font-medium shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
            isSignedIn
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-white/5 border-white/15 text-[#CBD5E1]'
          }`}
          aria-label="Cloud & Konto"
        >
          {syncBusy ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : isSignedIn ? (
            <Cloud className="w-4 h-4" />
          ) : (
            <CloudOff className="w-4 h-4 text-[#8B98AB]" />
          )}
          <span className="hidden sm:inline">{isSignedIn ? 'Cloud' : 'Anmelden'}</span>
        </button>
      </div>
    </header>
  );
};
