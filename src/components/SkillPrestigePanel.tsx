import React, { useState } from 'react';
import { ArrowUpRight, Lock, Network, Sparkles } from 'lucide-react';
import { PRESTIGE_MIN_LEVEL } from '../game/engine';
import { RADIAL_SKILL_NODES } from '../game/skillTree';
import { formatNumber } from '../game/format';
import { DerivedStats, GameState } from '../game/types';

interface SkillPrestigePanelProps {
  gameState: GameState;
  derived: DerivedStats;
  onExecutePrestige: () => void;
  onOpenSkills: () => void;
}

export const SkillPrestigePanel: React.FC<SkillPrestigePanelProps> = ({
  gameState,
  derived,
  onExecutePrestige,
  onOpenSkills,
}) => {
  const [confirmPrestigeOpen, setConfirmPrestigeOpen] = useState(false);

  const bd = derived.coreBreakdown;
  const runHighest = Math.max(gameState.runHighestLevel ?? gameState.totalLevel, gameState.totalLevel);
  const prestigeUnlocked = runHighest >= PRESTIGE_MIN_LEVEL;
  const gainedCores = derived.nextPrestigeCores;
  const canPrestige = prestigeUnlocked && gainedCores > 0;
  const unlockPct = Math.min(100, (runHighest / PRESTIGE_MIN_LEVEL) * 100);
  const unlockedSkillsCount = RADIAL_SKILL_NODES.filter(
    (n) => (gameState.skillNodes[n.id] ?? 0) > 0,
  ).length;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-2xl border border-[#252F3D] bg-[#151B23] p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-[#94A3B8]">
              Bisherige Prestiges: <strong className="text-[#E8EEF5]">{gameState.prestigeCount}</strong>
            </div>
            {prestigeUnlocked ? (
              <div className="font-display text-3xl font-bold tracking-wide leading-tight mt-1 text-emerald-400">
                +{formatNumber(gainedCores, 0)} Quantenkerne
              </div>
            ) : (
              <div className="font-display text-2xl font-bold tracking-wide leading-tight mt-1 text-amber-400 flex items-center gap-2">
                <Lock className="w-5 h-5 shrink-0" />
                Ab Level {PRESTIGE_MIN_LEVEL}
              </div>
            )}
            <div className="mt-1 text-xs text-[#94A3B8]">
              Reine Währung für den Skill-Tree ({unlockedSkillsCount}/{RADIAL_SKILL_NODES.length} freigeschaltet)
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
            {prestigeUnlocked ? (
              <Sparkles className="w-5 h-5 text-emerald-400" />
            ) : (
              <Lock className="w-5 h-5 text-amber-400" />
            )}
          </div>
        </div>

        {/* Level 10 Unlock Progress when locked */}
        {!prestigeUnlocked && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-amber-300">Fortschritt bis Prestige</span>
              <span className="font-mono-nums text-white">
                Level {runHighest} / {PRESTIGE_MIN_LEVEL}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/50 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-300"
                style={{ width: `${unlockPct}%` }}
              />
            </div>
            <p className="text-[11px] text-amber-100/80 leading-snug">
              Erreiche zuerst Level {PRESTIGE_MIN_LEVEL}, um deine ersten Quantenkerne freizuschalten.
            </p>
          </div>
        )}

        {/* Core Breakdown */}
        <div className="rounded-xl bg-[#0D1117] border border-white/10 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between text-[#CBD5E1]">
            <span>Ausdauer (alle 15+ Min. Laufzeit)</span>
            <span className="font-mono-nums text-sky-300 font-semibold">
              +{bd.enduranceCores} K
            </span>
          </div>
          <div className="flex items-center justify-between text-[#94A3B8] text-[11px]">
            <span>
              Laufzeit: {Math.floor(gameState.runMiningSeconds / 60)}m {Math.floor(gameState.runMiningSeconds % 60)}s · Max Level: {runHighest}
            </span>
            <span className="font-mono-nums text-sky-400">
              +1 K in {Math.floor(bd.nextEnduranceInSec / 60)}:{String(bd.nextEnduranceInSec % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="pt-2 border-t border-white/5 grid grid-cols-2 gap-2 text-[11px] font-mono-nums text-[#94A3B8]">
            <div>
              Aus Credits: <strong className="text-[#E8EEF5]">+{bd.creditCores} K</strong>
            </div>
            <div className="text-right">
              Ab Level {PRESTIGE_MIN_LEVEL}: <strong className="text-[#E8EEF5]">+{bd.depthCores} K</strong>
            </div>
          </div>
          {bd.skillMultiplier > 1.001 && (
            <div className="pt-1.5 border-t border-white/5 flex items-center justify-between text-[11px] font-mono-nums text-emerald-400">
              <span>Skill-Tree Kern-Bonus</span>
              <strong>×{bd.skillMultiplier.toFixed(2)}</strong>
            </div>
          )}
        </div>

        <div className="text-[11px] text-[#94A3B8] leading-relaxed rounded-xl bg-[#10151C] border border-[#252F3D] px-3 py-2.5">
          <strong className="text-emerald-400">Bleibt für immer:</strong> Quantenkerne &amp; alle gekauften Skill-Tree-Upgrades.
          <br />
          <strong className="text-amber-400">Setzt sich zurück:</strong> Level 1, Credits, Waffen, Module, Schiffe, Drohnen, Boosts, Kristalle, Relikte &amp; Optiken.
        </div>

        <button
          disabled={!canPrestige}
          onClick={() => setConfirmPrestigeOpen(true)}
          className={`w-full flex items-center justify-center gap-2 min-h-[52px] px-4 rounded-xl text-sm font-extrabold transition-transform active:scale-[0.98] cursor-pointer ${
            canPrestige
              ? 'bg-gradient-to-r from-amber-500 to-emerald-500 text-[#090C10] shadow-[0_6px_22px_rgba(16,185,129,0.28)]'
              : 'bg-[#0D1117] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
          }`}
        >
          {prestigeUnlocked ? <ArrowUpRight className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          {canPrestige
            ? `Prestige auslösen (+${formatNumber(gainedCores, 0)} Kerne)`
            : prestigeUnlocked
            ? 'Noch keine Kerne gesammelt'
            : `Freigeschaltet ab Level ${PRESTIGE_MIN_LEVEL} (${runHighest}/${PRESTIGE_MIN_LEVEL})`}
        </button>

        <button
          type="button"
          onClick={onOpenSkills}
          className="w-full min-h-[42px] rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Network className="w-3.5 h-3.5" />
          <span>Zum Reiter „Skills“ ({RADIAL_SKILL_NODES.length} Upgrades)</span>
        </button>
      </div>

      {/* Prestige Confirmation Modal */}
      {confirmPrestigeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setConfirmPrestigeOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#151B23] border border-[#364458] p-5 text-[#E8EEF5]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-bold tracking-wide text-amber-400">
              Prestige bestätigen
            </h3>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
              Du startest wieder auf <strong className="text-white">Galaxie 1 · Level 1</strong>.
              Credits, Waffen, Module, Schiffe, Drohnen, Boosts, Kristalle, Relikte und Optiken werden zurückgesetzt.
            </p>
            <div className="mt-3 p-3 rounded-lg bg-[#10151C] border border-[#252F3D] text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Du erhältst:</span>
                <span className="font-mono-nums font-bold text-emerald-400">
                  +{formatNumber(gainedCores, 0)} Quantenkerne
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#94A3B8] shrink-0">Bleibt für immer:</span>
                <span className="text-[#E8EEF5] text-right">
                  Quantenkerne &amp; Skill-Tree
                </span>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setConfirmPrestigeOpen(false)}
                className="min-h-[44px] rounded-lg border border-[#364458] bg-[#10151C] text-sm font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                onClick={() => {
                  setConfirmPrestigeOpen(false);
                  onExecutePrestige();
                }}
                className="min-h-[44px] rounded-lg bg-emerald-500 text-[#090C10] text-sm font-bold hover:bg-emerald-400 cursor-pointer"
              >
                Prestige starten
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
