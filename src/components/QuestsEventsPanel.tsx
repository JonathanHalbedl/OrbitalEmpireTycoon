import React, { useEffect, useState } from 'react';
import { Calendar, Check, Gift, Trophy } from 'lucide-react';
import { DAILY_QUESTS, MILESTONE_QUESTS } from '../game/catalog';
import { formatCountdown, formatNumber, getMsUntilNextDay } from '../game/format';
import { DerivedStats, GameState, QuestDef } from '../game/types';

interface QuestsEventsPanelProps {
  gameState: GameState;
  derived: DerivedStats;
  onClaimQuest: (quest: QuestDef) => void;
}

export const QuestsEventsPanel: React.FC<QuestsEventsPanelProps> = ({
  gameState,
  derived,
  onClaimQuest,
}) => {
  const [countdown, setCountdown] = useState(() => formatCountdown(getMsUntilNextDay()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(getMsUntilNextDay()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const getDailyProgress = (q: QuestDef): number => {
    switch (q.metric) {
      case 'blocksDestroyed':
        return gameState.stats.blocksDestroyed - gameState.dailyStartStats.blocksDestroyed;
      case 'totalTaps':
        return gameState.stats.totalTaps - gameState.dailyStartStats.totalTaps;
      case 'plasmaExplosions':
        return gameState.stats.plasmaExplosions - gameState.dailyStartStats.plasmaExplosions;
      case 'goldBlocksDestroyed':
        return gameState.stats.goldBlocksDestroyed - gameState.dailyStartStats.goldBlocksDestroyed;
      case 'asteroidsCleared':
        return gameState.stats.asteroidsCleared - gameState.dailyStartStats.asteroidsCleared;
      case 'upgradesBought':
        return gameState.stats.upgradesBought - gameState.dailyStartStats.upgradesBought;
      default:
        return 0;
    }
  };

  const getMilestoneProgress = (q: QuestDef): number => {
    if (q.metric === 'totalLevel') return gameState.highestLevel;
    if (q.metric === 'prestigeCount') return gameState.prestigeCount;
    if (q.metric === 'prestigeRank') return gameState.prestigeRank;
    return Number(gameState.stats[q.metric] ?? 0);
  };

  const renderQuestRow = (q: QuestDef, progress: number, claimed: boolean) => {
    const safeProgress = Math.max(0, Math.min(q.target, progress));
    const pct = (safeProgress / q.target) * 100;
    const ready = !claimed && safeProgress >= q.target;

    return (
      <div
        key={q.id}
        className={`snap-start px-3.5 py-2.5 flex items-center justify-between gap-3 ${
          ready ? 'bg-emerald-500/8' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm text-[#E8EEF5] truncate">{q.title}</span>
            <span className="font-mono-nums text-xs text-[#94A3B8] shrink-0">
              {formatNumber(safeProgress, 0)}/{formatNumber(q.target, 0)}
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[#090C10] overflow-hidden">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${pct}%`,
                backgroundColor: claimed ? '#64748B' : ready ? '#10B981' : '#F59E0B',
              }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] font-mono-nums text-[#CBD5E1]">
            <span className="text-amber-400">+{formatNumber(q.creditReward)} Credits</span>
            <span className="text-[#64748B]">·</span>
            <span className="text-sky-400">+{q.crystalReward} Kristalle</span>
            {q.coreReward && (
              <>
                <span className="text-[#64748B]">·</span>
                <span className="text-emerald-400">+{q.coreReward} Kerne</span>
              </>
            )}
          </div>
        </div>

        <button
          disabled={!ready}
          onClick={() => onClaimQuest(q)}
          className={`shrink-0 min-h-[44px] min-w-[86px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
            claimed
              ? 'bg-[#10151C] text-[#64748B] border border-[#252F3D] cursor-default'
              : ready
              ? 'bg-emerald-500 text-[#090C10] hover:bg-emerald-400'
              : 'bg-[#10151C] text-[#64748B] border border-[#252F3D] cursor-not-allowed'
          }`}
        >
          {claimed ? (
            <>
              <Check className="w-3.5 h-3.5" /> Fertig
            </>
          ) : ready ? (
            <>
              <Gift className="w-3.5 h-3.5" /> Abholen
            </>
          ) : (
            <span>Offen</span>
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Rotating Daily Event Card */}
      <div
        className="rounded-xl border bg-[#151B23] p-4"
        style={{ borderColor: `${derived.activeEvent.accentHex}66` }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Calendar className="w-3.5 h-3.5" style={{ color: derived.activeEvent.accentHex }} />
              <span>Heutiges Galaxie-Event · Wechsel in {countdown}</span>
            </div>
            <h3
              className="font-display text-2xl font-bold tracking-wide mt-1"
              style={{ color: derived.activeEvent.accentHex }}
            >
              {derived.activeEvent.name}
            </h3>
            <p className="mt-1 text-xs text-[#CBD5E1] leading-relaxed">
              {derived.activeEvent.description}
            </p>
            <div className="mt-2 font-mono-nums text-xs font-semibold text-[#E8EEF5]">
              {derived.activeEvent.modifierLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Quests */}
      <section className="rounded-xl border border-[#252F3D] bg-[#151B23] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#252F3D] flex items-center justify-between">
          <h3 className="font-display text-lg font-bold tracking-wide text-[#E8EEF5]">
            Tägliche Aufträge
          </h3>
          <span className="font-mono-nums text-xs text-[#94A3B8]">Reset in {countdown}</span>
        </div>
        <div className="divide-y divide-[#252F3D]">
          {DAILY_QUESTS.map((q) =>
            renderQuestRow(q, getDailyProgress(q), gameState.claimedDailyQuests.includes(q.id)),
          )}
        </div>
      </section>

      {/* Milestone Quests */}
      <section className="rounded-xl border border-[#252F3D] bg-[#151B23] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#252F3D] flex items-center justify-between">
          <h3 className="font-display text-lg font-bold tracking-wide text-[#E8EEF5] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Meilenstein-Quests
          </h3>
          <span className="text-xs text-[#94A3B8]">Einmalig</span>
        </div>
        <div className="divide-y divide-[#252F3D]">
          {MILESTONE_QUESTS.map((q) =>
            renderQuestRow(q, getMilestoneProgress(q), gameState.claimedMilestones.includes(q.id)),
          )}
        </div>
      </section>
    </div>
  );
};
