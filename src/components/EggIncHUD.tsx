import React from 'react';
import {
  Award,
  Cloud,
  CloudOff,
  Cpu,
  FastForward,
  LayoutGrid,
  Music,
  Network,
  RefreshCw,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { PRESTIGE_MIN_LEVEL } from '../game/engine';
import { formatNumber } from '../game/format';
import { DerivedStats, GameState } from '../game/types';
import { LiveMeteoriteHUD } from './AsteroidCanvas';

export type DrawerId = 'upgrades' | 'drones' | 'skills' | 'prestige' | 'quests' | 'menu' | null;

interface EggIncHUDProps {
  gameState: GameState;
  derived: DerivedStats;
  liveHUD: LiveMeteoriteHUD;
  activeDrawer: DrawerId;
  claimableQuestsCount: number;
  canPrestige: boolean;
  isSignedIn: boolean;
  syncBusy: boolean;
  onLogoTap: () => void;
  onOpenDrawer: (id: Exclude<DrawerId, null>) => void;
  onOpenCloud: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

const DOCK_BUTTONS: {
  id: Exclude<DrawerId, null>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  { id: 'upgrades', label: 'Schiff', icon: Wrench, accent: '#F59E0B' },
  { id: 'drones', label: 'Drohnen', icon: Cpu, accent: '#38BDF8' },
  { id: 'skills', label: 'Skills', icon: Network, accent: '#10B981' },
  { id: 'prestige', label: 'Prestige', icon: Award, accent: '#FBBF24' },
  { id: 'quests', label: 'Quests', icon: Target, accent: '#F97316' },
  { id: 'menu', label: 'Menü', icon: LayoutGrid, accent: '#CBD5E1' },
];

function formatETA(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds < 60) return `~${Math.ceil(seconds)}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `~${m}m ${s}s`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `~${h}h ${m}m`;
}

export const EggIncHUD: React.FC<EggIncHUDProps> = ({
  gameState,
  derived,
  liveHUD,
  activeDrawer,
  claimableQuestsCount,
  canPrestige,
  isSignedIn,
  syncBusy,
  onLogoTap,
  onOpenDrawer,
  onOpenCloud,
  onToggleMute,
  onToggleMusic,
}) => {
  const galaxy = Math.floor((gameState.totalLevel - 1) / 10) + 1;
  const isBoss = gameState.totalLevel % 5 === 0;
  const runHighest = Math.max(gameState.runHighestLevel ?? gameState.totalLevel, gameState.totalLevel);
  const gainedCores = derived.nextPrestigeCores;
  const etaSec = liveHUD.hp > 0 && derived.totalDps > 0 ? liveHUD.hp / derived.totalDps : 0;
  const isSlowWall = !liveHUD.isWarping && etaSec >= 45;
  const showPrestigeChip =
    !activeDrawer &&
    runHighest >= PRESTIGE_MIN_LEVEL &&
    (gainedCores >= 5 || (isSlowWall && gainedCores >= 2));

  return (
    <>
      {/* === FLOATING TOP HUD === */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 pt-safe">
        <div className="max-w-2xl mx-auto px-3 pt-2.5 flex items-start justify-between gap-2">
          {/* Top-Left: Clean Medallion Logo (7 quick taps -> Cheat Menu) */}
          <button
            type="button"
            onClick={onLogoTap}
            className="pointer-events-auto flex items-center gap-2 select-none cursor-pointer focus:outline-none active:scale-95 transition-transform"
            aria-label="Orbital Tycoon"
          >
            <img
              src={`${import.meta.env.BASE_URL}src/assets/images/orbital_tycoon_icon_1798014958923.jpg`}
              alt="Orbital Tycoon"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-400/70 shadow-lg shrink-0"
            />
            <div className="hidden sm:block text-left leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              <div className="font-display text-base font-bold text-[#F1F5F9]">Orbital</div>
              <div className="text-[10px] font-semibold text-amber-400">Galaxie {galaxy}</div>
            </div>
          </button>

          {/* Top-Center: Hero Floating Credits Counter */}
          <div className="flex-1 min-w-0 flex flex-col items-center text-center">
            <div className="font-mono-nums text-[28px] sm:text-[34px] font-extrabold tracking-tight text-white leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)]">
              {formatNumber(gameState.credits)}
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-mono-nums font-semibold drop-shadow-[0_1px_5px_rgba(0,0,0,0.95)]">
              <span className="text-amber-300">{formatNumber(derived.totalDps)} DPS</span>
              <span className="text-white/35">·</span>
              <span className="text-sky-300">{formatNumber(gameState.quantumCrystals, 0)} Kr.</span>
              <span className="text-white/35">·</span>
              <span className="text-emerald-300">{formatNumber(gameState.quantumCores, 0)} K</span>
            </div>
          </div>

          {/* Top-Right: Music, Sound & Cloud Icons */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMusic}
              className={`relative w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
                !gameState.musicMuted && !gameState.soundMuted
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                  : 'bg-[#090C10]/60 border-white/15 text-[#94A3B8]'
              }`}
              aria-label="Musik umschalten"
              title={gameState.musicMuted ? 'Hintergrundmusik einschalten' : 'Hintergrundmusik ausschalten'}
            >
              <Music className="w-4 h-4" />
              {(gameState.musicMuted || gameState.soundMuted) && (
                <span className="absolute w-5 h-[1.5px] bg-[#94A3B8] rotate-45 rounded-full pointer-events-none" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="w-9 h-9 rounded-full bg-[#090C10]/60 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#E2E8F0] active:scale-90 transition-transform cursor-pointer"
              aria-label="Ton umschalten"
              title={gameState.soundMuted ? 'Ton einschalten' : 'Ton stummschalten'}
            >
              {gameState.soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenCloud}
              className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                isSignedIn
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#090C10]/60 border-white/15 text-[#CBD5E1]'
              }`}
              aria-label="Cloud & Rangliste"
            >
              {syncBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isSignedIn ? (
                <Cloud className="w-4 h-4" />
              ) : (
                <CloudOff className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Clean Minimal Galaxy & Level Strip (no arrows, no pause button!) */}
        <div className="max-w-sm mx-auto px-4 mt-2.5 flex flex-col items-center">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase text-[#F1F5F9] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            <span className="text-sky-200">Galaxie {galaxy}</span>
            <span className="text-white/40">·</span>
            <span className={isBoss ? 'text-amber-400' : 'text-white'}>
              Level {gameState.totalLevel}{isBoss ? ' · Boss' : ''}
            </span>
          </div>

          {/* Slim Floating Material, HP % & ETA Bar */}
          <div className="w-full max-w-[260px] mt-1.5">
            <div className="flex items-center justify-between text-[10px] leading-none mb-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] gap-2">
              <span className="font-semibold text-[#E8EEF5] truncate">{liveHUD.materialName}</span>
              <span className="font-mono-nums font-bold shrink-0 flex items-center gap-1.5">
                {!liveHUD.isWarping && etaSec > 0 && (
                  <span className={isSlowWall ? 'text-amber-400' : 'text-[#94A3B8]'}>
                    {formatETA(etaSec)}
                  </span>
                )}
                <span className="text-amber-300">
                  {liveHUD.isWarping ? 'WARP' : `${liveHUD.minedPct}%`}
                </span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-black/60 border border-white/15 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${liveHUD.minedPct}%`,
                  backgroundColor: liveHUD.glowColor,
                }}
              />
            </div>
          </div>

          {/* Active Shop Buff Indicators */}
          {(derived.activeBuffsNow.overdrive || derived.activeBuffsNow.goldRush || derived.activeBuffsNow.rapidFire) && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap justify-center">
              {derived.activeBuffsNow.overdrive && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 border border-orange-400/50 text-orange-300 text-[10px] font-semibold">
                  <FastForward className="w-2.5 h-2.5" /> 2× DMG
                </span>
              )}
              {derived.activeBuffsNow.goldRush && (
                <span className="px-2 py-0.5 rounded-full bg-black/60 border border-amber-400/50 text-amber-300 text-[10px] font-semibold">
                  2,2× Cr.
                </span>
              )}
              {derived.activeBuffsNow.rapidFire && (
                <span className="px-2 py-0.5 rounded-full bg-black/60 border border-sky-400/50 text-sky-300 text-[10px] font-semibold">
                  +80% Tempo
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* === FLOATING BOTTOM GAME DOCK === */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 pb-safe">
        <div className="max-w-md mx-auto px-3 pb-3 flex flex-col items-center gap-2.5">
          {/* Floating Prestige Ready Callout */}
          {showPrestigeChip && (
            <button
              type="button"
              onClick={() => onOpenDrawer('prestige')}
              className="pointer-events-auto animate-gentle-float flex items-center gap-2 px-3.5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 text-[#090C10] shadow-[0_6px_24px_rgba(16,185,129,0.4)] active:scale-95 transition-transform cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="text-xs font-extrabold whitespace-nowrap">
                {isSlowWall ? 'Prestige empfohlen' : 'Prestige bereit'}
              </span>
              <span className="font-mono-nums text-[11px] font-bold bg-[#090C10]/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                +{formatNumber(gainedCores, 0)} K
              </span>
            </button>
          )}

          {/* 6 Crisp Floating Round-Rect Game Buttons */}
          <div className="pointer-events-auto flex items-center justify-center gap-2 sm:gap-3">
            {DOCK_BUTTONS.map((btn) => {
              const Icon = btn.icon;
              const isActive = activeDrawer === btn.id;
              const showQuestBadge = btn.id === 'quests' && claimableQuestsCount > 0;
              const showPrestigeDot = btn.id === 'prestige' && canPrestige;
              const showSkillsDot = btn.id === 'skills' && gameState.quantumCores > 0;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onOpenDrawer(btn.id)}
                  className="group flex flex-col items-center gap-1 active:scale-90 transition-transform cursor-pointer select-none"
                  aria-label={btn.label}
                >
                  <div
                    className={`relative w-[50px] h-[50px] sm:w-[54px] sm:h-[54px] rounded-[16px] sm:rounded-[18px] flex items-center justify-center border-2 backdrop-blur-xl shadow-[0_8px_20px_rgba(0,0,0,0.55)] transition-all ${
                      isActive
                        ? 'scale-105 bg-[#1C2634]/95'
                        : 'bg-[#0F151E]/82 border-white/15 group-hover:border-white/30'
                    }`}
                    style={
                      isActive
                        ? { borderColor: btn.accent, boxShadow: `0 0 20px ${btn.accent}55` }
                        : undefined
                    }
                  >
                    <span style={{ color: isActive || showPrestigeDot || showSkillsDot ? btn.accent : '#E2E8F0' }}>
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                    </span>
                    {showQuestBadge && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-emerald-500 text-[#090C10] text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#090C10]">
                        {claimableQuestsCount}
                      </span>
                    )}
                    {showPrestigeDot && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-[#090C10] animate-pulse" />
                    )}
                    {showSkillsDot && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#090C10]" />
                    )}
                  </div>
                  <span className="text-[9.5px] sm:text-[10px] font-bold tracking-wide text-[#E2E8F0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] whitespace-nowrap">
                    {btn.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
};
