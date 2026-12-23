import React, { useState } from 'react';
import { Lock, X, Zap, RotateCcw } from 'lucide-react';
import { formatNumber } from '../game/format';
import { GameState } from '../game/types';

interface CheatMenuModalProps {
  gameState: GameState;
  onClose: () => void;
  onGrantCurrency: (type: 'credits' | 'crystals' | 'cores', amount: number) => void;
  onJumpLevel: (targetLevel: number) => void;
  onSetPrestigeRank: (rank: number) => void;
  onUnlockAllShips: () => void;
  onTriggerAllBuffs: () => void;
  onToggleExcludeBoard: () => void;
  onTimeWarp: (seconds: number) => void;
  onResetGame: () => void;
}

export const CheatMenuModal: React.FC<CheatMenuModalProps> = ({
  gameState,
  onClose,
  onGrantCurrency,
  onJumpLevel,
  onUnlockAllShips,
  onTriggerAllBuffs,
  onToggleExcludeBoard,
  onTimeWarp,
  onResetGame,
}) => {
  const [customAmount, setCustomAmount] = useState('1000000');
  const [levelInput, setLevelInput] = useState(String(gameState.totalLevel + 5));

  const parsedAmount = Math.max(0, Number(customAmount) || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto deck-scroll rounded-xl bg-[#151B23] border border-amber-500/60 p-5 text-[#E8EEF5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#252F3D]">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-amber-400">
              Geheimes Cheat-Menü
            </h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1C242F] cursor-pointer"
            aria-label="Schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Fair-Play Leaderboard Toggle */}
        <label className="mt-3 flex items-center justify-between gap-3 p-3 rounded-lg bg-[#10151C] border border-[#252F3D] text-xs cursor-pointer">
          <div>
            <div className="font-semibold text-[#E8EEF5]">Fair-Play Ranglisten-Schutz</div>
            <div className="text-[#94A3B8] mt-0.5">
              {gameState.excludeCheatsFromBoard
                ? 'Cheat-Spielstände werden nicht in die globale Rangliste hochgeladen.'
                : 'Warnung: Ranglisten-Uploads sind trotz Cheats aktiviert.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={gameState.excludeCheatsFromBoard}
            onChange={onToggleExcludeBoard}
            className="w-5 h-5 accent-amber-500 shrink-0"
          />
        </label>

        {/* Currency balances */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center font-mono-nums">
          <div className="p-2 rounded-lg bg-[#090C10] border border-[#252F3D]">
            <div className="text-[10px] text-[#94A3B8]">Credits</div>
            <div className="text-xs font-bold text-amber-400 mt-0.5">
              {formatNumber(gameState.credits)}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-[#090C10] border border-[#252F3D]">
            <div className="text-[10px] text-[#94A3B8]">Kristalle</div>
            <div className="text-xs font-bold text-sky-400 mt-0.5">
              {formatNumber(gameState.quantumCrystals, 0)}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-[#090C10] border border-[#252F3D]">
            <div className="text-[10px] text-[#94A3B8]">Kerne</div>
            <div className="text-xs font-bold text-emerald-400 mt-0.5">
              {formatNumber(gameState.quantumCores, 0)}
            </div>
          </div>
        </div>

        {/* Custom amount input */}
        <div className="mt-4 space-y-2.5">
          <div className="text-xs font-semibold text-[#CBD5E1]">Wunschbetrag vergeben</div>
          <input
            type="number"
            min="0"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-lg bg-[#090C10] border border-[#364458] font-mono-nums text-sm text-[#E8EEF5] focus:outline-none focus:border-amber-500"
          />
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onGrantCurrency('credits', parsedAmount)}
              className="min-h-[42px] rounded-lg bg-amber-500 text-[#090C10] text-xs font-semibold hover:bg-amber-400 cursor-pointer"
            >
              + Credits
            </button>
            <button
              onClick={() => onGrantCurrency('crystals', parsedAmount)}
              className="min-h-[42px] rounded-lg bg-sky-500 text-[#090C10] text-xs font-semibold hover:bg-sky-400 cursor-pointer"
            >
              + Kristalle
            </button>
            <button
              onClick={() => onGrantCurrency('cores', parsedAmount)}
              className="min-h-[42px] rounded-lg bg-emerald-500 text-[#090C10] text-xs font-semibold hover:bg-emerald-400 cursor-pointer"
            >
              + Kerne
            </button>
          </div>

          {/* Quick presets */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => onGrantCurrency('credits', 1e9)}
              className="min-h-[38px] rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-mono-nums font-semibold cursor-pointer"
            >
              +1B Credits
            </button>
            <button
              onClick={() => onGrantCurrency('credits', 1e15)}
              className="min-h-[38px] rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-mono-nums font-semibold cursor-pointer"
            >
              +1Qa Credits
            </button>
            <button
              onClick={() => onGrantCurrency('crystals', 10_000)}
              className="min-h-[38px] rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-300 text-xs font-mono-nums font-semibold cursor-pointer"
            >
              +10.000 Kristalle
            </button>
            <button
              onClick={() => onGrantCurrency('cores', 5_000)}
              className="min-h-[38px] rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-mono-nums font-semibold cursor-pointer"
            >
              +5.000 Kerne
            </button>
          </div>
        </div>

        {/* Progression Shortcuts */}
        <div className="mt-5 pt-4 border-t border-[#252F3D] space-y-3">
          <div className="text-xs font-semibold text-[#CBD5E1]">Level & Prestige steuern</div>

          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              max="5000"
              value={levelInput}
              onChange={(e) => setLevelInput(e.target.value)}
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#090C10] border border-[#252F3D] font-mono-nums text-sm"
            />
            <button
              onClick={() => onJumpLevel(Math.max(1, Math.floor(Number(levelInput) || 1)))}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#1C242F] border border-[#364458] text-xs font-semibold hover:border-amber-500 cursor-pointer whitespace-nowrap"
            >
              Level setzen
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onUnlockAllShips}
              className="min-h-[40px] rounded-lg bg-[#1C242F] border border-[#364458] text-xs font-semibold hover:border-amber-500 cursor-pointer"
            >
              Alle 8 Schiffe
            </button>
            <button
              onClick={onTriggerAllBuffs}
              className="min-h-[40px] rounded-lg bg-[#1C242F] border border-orange-500/40 text-orange-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> Alle Boosts (1h)
            </button>
            <button
              onClick={() => onTimeWarp(3600)}
              className="min-h-[40px] rounded-lg bg-[#1C242F] border border-[#364458] text-xs font-semibold cursor-pointer"
            >
              +1 Std. Ertrag
            </button>
            <button
              onClick={() => onTimeWarp(86400)}
              className="min-h-[40px] rounded-lg bg-[#1C242F] border border-[#364458] text-xs font-semibold cursor-pointer"
            >
              +24 Std. Ertrag
            </button>
          </div>
        </div>

        {/* Full Reset */}
        <div className="mt-5 pt-4 border-t border-[#252F3D]">
          <button
            onClick={() => {
              onResetGame();
              onClose();
            }}
            className="w-full min-h-[40px] rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-red-500/20 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Spielstand komplett zurücksetzen
          </button>
        </div>
      </div>
    </div>
  );
};
