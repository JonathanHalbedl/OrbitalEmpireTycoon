import React, { useEffect, useState } from 'react';
import {
  Check,
  Cog,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  Lock,
  Package,
  Radar,
  Rocket,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { DRONES, SHIP_CLASSES, SHIP_MODULES, WEAPONS } from '../game/catalog';
import {
  getDiscountedCost,
  getMilestoneMultiplier,
  getNextDamageMilestone,
  getPrevDamageMilestone,
  getSkillDiscountMultiplier,
} from '../game/engine';
import { calcBulkPurchase, formatNumber } from '../game/format';
import {
  BuyMultiplier,
  DerivedStats,
  DroneId,
  GameState,
  ShipClassId,
  ShipModuleId,
  WeaponId,
} from '../game/types';

export type CleanShipTab = 'weapons' | 'modules' | 'ships' | 'drones';

interface ShipFleetPanelProps {
  gameState: GameState;
  derived: DerivedStats;
  initialSubTab?: CleanShipTab;
  onBuyModule: (id: ShipModuleId, count: number, cost: number) => void;
  onBuyWeapon: (id: WeaponId, count: number, cost: number) => void;
  onSelectOrBuyShip: (id: ShipClassId) => void;
  onBuyDrone: (id: DroneId, count: number, cost: number) => void;
}

const BUY_MODES: { id: BuyMultiplier; label: string }[] = [
  { id: 1, label: '1×' },
  { id: 10, label: '10×' },
  { id: 'max', label: 'MAX' },
];

const MODULE_ICONS: Record<ShipModuleId, React.ComponentType<{ className?: string }>> = {
  drillPower: Crosshair,
  hullArmor: Shield,
  reactor: Flame,
  thrusters: Gauge,
  scanner: Radar,
  cargo: Package,
};

export const ShipFleetPanel: React.FC<ShipFleetPanelProps> = ({
  gameState,
  derived,
  initialSubTab = 'weapons',
  onBuyModule,
  onBuyWeapon,
  onSelectOrBuyShip,
  onBuyDrone,
}) => {
  const [tab, setTab] = useState<CleanShipTab>(initialSubTab);
  const [buyMode, setBuyMode] = useState<BuyMultiplier>(1);

  useEffect(() => {
    setTab(initialSubTab);
  }, [initialSubTab]);

  const discount = getSkillDiscountMultiplier(gameState);
  const totalDrones = Object.values(gameState.drones).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-2">
      {/* Compact Touchscreen Tab Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-4 flex-1 p-1 bg-[#10151C] rounded-xl border border-[#252F3D]">
          {([
            { id: 'weapons', label: 'Waffen' },
            { id: 'modules', label: 'Module' },
            { id: 'ships', label: 'Schiffe' },
            { id: 'drones', label: 'Drohnen' },
          ] as { id: CleanShipTab; label: string }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#1C242F] text-amber-400'
                  : 'text-[#94A3B8] hover:text-[#E8EEF5]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Action Strip: Live DPS + Buy Amount */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="text-[11px] font-mono-nums text-[#94A3B8]">
          {tab === 'drones' ? (
            <>
              <span className="text-[#E8EEF5] font-semibold">{totalDrones}</span> Drohnen ·{' '}
              <span className="text-sky-400 font-semibold">{formatNumber(derived.droneDps)} DPS</span>
            </>
          ) : (
            <>
              Flotte: <span className="text-amber-400 font-semibold">{formatNumber(derived.totalDps)} DPS</span>
            </>
          )}
        </div>

        {tab !== 'ships' && (
          <div className="flex items-center gap-0.5 p-0.5 bg-[#10151C] rounded-lg border border-[#252F3D]">
            {BUY_MODES.map((m) => (
              <button
                key={String(m.id)}
                onClick={() => setBuyMode(m.id)}
                className={`min-h-[28px] px-2 rounded-md text-[11px] font-mono-nums font-semibold transition-colors cursor-pointer ${
                  buyMode === m.id
                    ? 'bg-amber-500 text-[#090C10]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* === WEAPONS (all 6 fit completely visible on mobile!) === */}
      {tab === 'weapons' && (
        <div className="space-y-1.5">
          {WEAPONS.map((w) => {
            const lvl = gameState.weapons[w.id] ?? 0;
            const locked = lvl === 0;
            const unlockCost = getDiscountedCost(gameState, w.unlockCost);
            const bulk = locked
              ? { count: 1, totalCost: unlockCost, canAfford: gameState.credits >= unlockCost }
              : calcBulkPurchase(w.baseCost * discount, w.costScale, lvl, gameState.credits, buyMode);
            const milestoneMult = locked ? 1 : getMilestoneMultiplier(lvl);
            const prevMilestone = locked ? 0 : getPrevDamageMilestone(lvl);
            const nextMilestone = locked ? 10 : getNextDamageMilestone(lvl);
            const milestonePct = locked
              ? 0
              : Math.min(100, Math.max(0, ((lvl - prevMilestone) / Math.max(1, nextMilestone - prevMilestone)) * 100));

            return (
              <div
                key={w.id}
                className="snap-start flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#151B23] border border-[#252F3D]"
              >
                {/* Compact Icon tile */}
                <div
                  className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#252F3D] flex items-center justify-center shrink-0"
                  style={{ color: w.color }}
                >
                  {locked ? <Lock className="w-4 h-4 text-[#64748B]" /> : <Zap className="w-4 h-4" />}
                </div>

                {/* Tight 2-line info + slim milestone bar */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="font-semibold text-[13.5px] leading-tight text-[#E8EEF5] truncate">
                      {w.name}
                    </span>
                    <span className="font-mono-nums text-[10.5px] leading-tight text-[#94A3B8] shrink-0 flex items-center gap-1">
                      {!locked && milestoneMult > 1 && (
                        <span className="text-amber-400 font-semibold">×{formatNumber(milestoneMult)}</span>
                      )}
                      <span>{locked ? 'Neu' : `St.${lvl}`}</span>
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[11px] leading-tight text-[#CBD5E1] flex items-center justify-between gap-1.5">
                    <span style={{ color: locked ? '#64748B' : w.color }} className="truncate">
                      {locked ? `Basis ${formatNumber(w.baseDps)} DPS` : `${formatNumber(derived.weaponDps[w.id])} DPS`}
                    </span>
                    <span className="text-[9.5px] text-[#64748B] shrink-0">
                      {locked ? w.rangeLabel : `→ St.${nextMilestone} = 2×`}
                    </span>
                  </div>
                  {!locked && (
                    <div className="mt-1 h-1 rounded-full bg-[#090C10] overflow-hidden">
                      <div
                        className="h-full transition-[width] duration-200"
                        style={{ width: `${milestonePct}%`, backgroundColor: w.color }}
                      />
                    </div>
                  )}
                </div>

                {/* Thumb-friendly Buy Button */}
                <button
                  disabled={!bulk.canAfford}
                  onClick={() => onBuyWeapon(w.id, bulk.count, bulk.totalCost)}
                  className={`shrink-0 min-h-[44px] min-w-[84px] px-2.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                    bulk.canAfford
                      ? 'bg-amber-500 text-[#090C10] hover:bg-amber-400'
                      : 'bg-[#0E1319] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <span className="leading-tight">{locked ? 'Kaufen' : `+${bulk.count} Lvl`}</span>
                  <span className="font-mono-nums text-[11.5px] leading-tight mt-0.5">
                    {formatNumber(bulk.totalCost)}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* === MODULES (all 6 fit completely visible on mobile!) === */}
      {tab === 'modules' && (
        <div className="space-y-1.5">
          {SHIP_MODULES.map((m) => {
            const Icon = MODULE_ICONS[m.id] ?? Cog;
            const lvl = gameState.shipModules[m.id] ?? 0;
            const isMax = m.maxLevel !== undefined && lvl >= m.maxLevel;
            const pct = m.maxLevel ? Math.min(100, (lvl / m.maxLevel) * 100) : 0;
            const isDrillMilestone = m.id === 'drillPower';
            const drillMilestoneMult = isDrillMilestone ? getMilestoneMultiplier(lvl) : 1;
            const drillPrev = isDrillMilestone ? getPrevDamageMilestone(lvl) : 0;
            const drillNext = isDrillMilestone ? getNextDamageMilestone(lvl) : 10;
            const drillPct = isDrillMilestone
              ? Math.min(100, Math.max(0, ((lvl - drillPrev) / Math.max(1, drillNext - drillPrev)) * 100))
              : 0;
            const bulk = calcBulkPurchase(
              m.baseCost * discount,
              m.costScale,
              lvl,
              gameState.credits,
              buyMode,
              m.maxLevel,
            );

            return (
              <div
                key={m.id}
                className="snap-start flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#151B23] border border-[#252F3D]"
              >
                <div className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#252F3D] flex items-center justify-center shrink-0 text-amber-400">
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="font-semibold text-[13.5px] leading-tight text-[#E8EEF5] truncate">
                      {m.name}
                    </span>
                    <span className="font-mono-nums text-[10.5px] leading-tight text-amber-400 shrink-0 flex items-center gap-1">
                      {isDrillMilestone && drillMilestoneMult > 1 && (
                        <span className="text-emerald-400 font-semibold">×{formatNumber(drillMilestoneMult)}</span>
                      )}
                      <span>St.{lvl}{m.maxLevel ? `/${m.maxLevel}` : ''}</span>
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] leading-tight flex items-center justify-between gap-1.5">
                    <span className="text-emerald-400 font-medium truncate">{m.effectPerLevel}</span>
                    {isDrillMilestone && (
                      <span className="font-mono-nums text-[9.5px] text-amber-400/80 shrink-0">
                        → St.{drillNext} = 2×
                      </span>
                    )}
                  </div>
                  {isDrillMilestone ? (
                    <div className="mt-1 h-1 rounded-full bg-[#090C10] overflow-hidden">
                      <div
                        className="h-full bg-amber-500 transition-[width] duration-200"
                        style={{ width: `${drillPct}%` }}
                      />
                    </div>
                  ) : (
                    m.maxLevel && (
                      <div className="mt-1 h-1 rounded-full bg-[#090C10] overflow-hidden">
                        <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                      </div>
                    )
                  )}
                </div>

                <button
                  disabled={isMax || !bulk.canAfford}
                  onClick={() => onBuyModule(m.id, bulk.count, bulk.totalCost)}
                  className={`shrink-0 min-h-[44px] min-w-[84px] px-2.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                    isMax
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default'
                      : bulk.canAfford
                      ? 'bg-amber-500 text-[#090C10] hover:bg-amber-400'
                      : 'bg-[#0E1319] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {isMax ? (
                    <span>MAX</span>
                  ) : (
                    <>
                      <span className="leading-tight">+{bulk.count} Lvl</span>
                      <span className="font-mono-nums text-[11.5px] leading-tight mt-0.5">
                        {formatNumber(bulk.totalCost)}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* === SHIPS === */}
      {tab === 'ships' && (
        <div className="space-y-1.5">
          {SHIP_CLASSES.map((ship) => {
            const owned = gameState.ownedShips.includes(ship.id);
            const active = gameState.activeShip === ship.id;
            const cost = getDiscountedCost(gameState, ship.unlockCost);
            const canAfford = gameState.credits >= cost;

            return (
              <div
                key={ship.id}
                className={`snap-start flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border transition-colors ${
                  active
                    ? 'bg-[#1C242F] border-amber-500/60'
                    : 'bg-[#151B23] border-[#252F3D]'
                }`}
              >
                <div
                  className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#252F3D] flex items-center justify-center shrink-0"
                  style={{ color: ship.accentColor }}
                >
                  <Rocket className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="font-semibold text-[13px] leading-tight text-[#E8EEF5] truncate">
                      {ship.name}
                    </span>
                    <span className="font-mono-nums text-[10.5px] leading-tight text-[#94A3B8] shrink-0">
                      T{ship.tier}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[11px] leading-tight flex items-center gap-1.5">
                    <span className="text-amber-400 font-semibold">×{ship.damageMultiplier} DMG</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#94A3B8] truncate">+{Math.round(ship.speedBonus * 100)}% Tempo</span>
                  </div>
                </div>

                <button
                  disabled={!owned && !canAfford}
                  onClick={() => onSelectOrBuyShip(ship.id)}
                  className={`shrink-0 min-h-[42px] min-w-[84px] px-2.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                      : owned
                      ? 'bg-[#10151C] border border-[#364458] text-[#E8EEF5]'
                      : canAfford
                      ? 'bg-amber-500 text-[#090C10] hover:bg-amber-400'
                      : 'bg-[#0E1319] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {active ? (
                    <span className="flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Aktiv
                    </span>
                  ) : owned ? (
                    <span>Wählen</span>
                  ) : (
                    <>
                      <span className="leading-tight">Kaufen</span>
                      <span className="font-mono-nums text-[11px] leading-tight mt-0.5">
                        {formatNumber(cost)}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* === DRONES (all 6 fit completely visible on mobile!) === */}
      {tab === 'drones' && (
        <div className="space-y-1.5">
          {DRONES.map((d) => {
            const count = gameState.drones[d.id] ?? 0;
            const isMax = count >= d.maxCount;
            const pct = (count / d.maxCount) * 100;
            const bulk = calcBulkPurchase(
              d.baseCost * discount,
              d.costScale,
              count,
              gameState.credits,
              buyMode,
              d.maxCount,
            );

            return (
              <div
                key={d.id}
                className="snap-start flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#151B23] border border-[#252F3D]"
              >
                <div
                  className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#252F3D] flex items-center justify-center shrink-0"
                  style={{ color: d.color }}
                >
                  {d.crystalBonusPerUnit > 0 ? <Sparkles className="w-4 h-4" /> : <Cpu className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="font-semibold text-[13.5px] leading-tight text-[#E8EEF5] truncate">
                      {d.name}
                    </span>
                    <span className="font-mono-nums text-[10.5px] leading-tight text-sky-400 shrink-0">
                      {count}/{d.maxCount}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[11px] leading-tight flex items-center gap-1.5 text-[#CBD5E1]">
                    <span>{formatNumber(d.baseDps)} DPS</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-amber-400">+{Math.round(d.creditBonusPerUnit * 100)}% Cr</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-[#090C10] overflow-hidden">
                    <div className="h-full" style={{ width: `${pct}%`, backgroundColor: d.color }} />
                  </div>
                </div>

                <button
                  disabled={isMax || !bulk.canAfford}
                  onClick={() => onBuyDrone(d.id, bulk.count, bulk.totalCost)}
                  className={`shrink-0 min-h-[44px] min-w-[84px] px-2.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                    isMax
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default'
                      : bulk.canAfford
                      ? 'bg-sky-500 text-[#090C10] hover:bg-sky-400'
                      : 'bg-[#0E1319] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {isMax ? (
                    <span>MAX</span>
                  ) : (
                    <>
                      <span className="leading-tight">+{bulk.count} Stk</span>
                      <span className="font-mono-nums text-[11.5px] leading-tight mt-0.5">
                        {formatNumber(bulk.totalCost)}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
