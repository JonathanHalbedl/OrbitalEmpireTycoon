import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Anchor,
  Atom,
  Award,
  BatteryCharging,
  Bomb,
  Boxes,
  Check,
  Coins,
  Compass,
  Cpu,
  Crosshair,
  Crown,
  Diamond,
  Disc,
  Eye,
  Flame,
  Gauge,
  Gem,
  Hammer,
  Layers,
  Lock,
  Magnet,
  Minus,
  Moon,
  Orbit,
  Percent,
  Pickaxe,
  Plus,
  Radar,
  Radio,
  Rocket,
  RotateCcw,
  Satellite,
  Scale,
  Shield,
  Sparkles,
  Sun,
  Tag,
  Target,
  TrendingUp,
  Trophy,
  Vault,
  Wrench,
  Zap,
} from 'lucide-react';
import { RING_RADII, SKILL_BRANCH_META, RADIAL_SKILL_NODES as SKILL_NODES } from '../game/skillTree';
import { getSkillCost, isSkillUnlocked, totalSpentSkillCores } from '../game/engine';
import { formatNumber } from '../game/format';
import { GameState, SkillBranchId, SkillNodeDef } from '../game/types';

interface RadialSkillTreeProps {
  gameState: GameState;
  onUpgradeSkill: (nodeId: string) => void;
  onRespecSkills: () => void;
}

const MIN_ZOOM = 0.28;
const MAX_ZOOM = 1.9;
const DEFAULT_ZOOM = 0.44;

/** Unique, meaningful Lucide icon for every single one of the 54 radial skills */
const SKILL_ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  // Center Root
  root: Atom,

  // Branch: Bohrer & Kraft
  d_r1: Pickaxe,
  d_r2a: Wrench,
  d_r2b: Hammer,
  d_r3a: Gauge,
  d_r3b: Shield,
  d_r3c: Crosshair,
  d_r4a: Diamond,
  d_r4b: Anchor,
  d_r4c: Target,
  d_r4d: Award,
  d_r5a: Rocket,
  d_r5b: Trophy,
  d_r5c: Crown,

  // Branch: Waffen & Plasma
  w_r1: BatteryCharging,
  w_r2a: Eye,
  w_r2b: Disc,
  w_r3a: Zap,
  w_r3b: Flame,
  w_r3c: Bomb,
  w_r4a: Activity,
  w_r4b: Satellite,
  w_r4c: Radar,
  w_r4d: Layers,
  w_r5a: Compass,
  w_r5b: Sun,
  w_r5c: Sparkles,

  // Branch: Flotte & Drohnen
  f_r1: Cpu,
  f_r2a: Magnet,
  f_r2b: Boxes,
  f_r3a: Radio,
  f_r3b: Orbit,
  f_r3c: Moon,
  f_r4a: TrendingUp,
  f_r4b: Layers,
  f_r4c: Gem,
  f_r4d: Vault,
  f_r5a: Atom,
  f_r5b: Scale,
  f_r5c: Rocket,

  // Branch: Wirtschaft & Kerne
  e_r1: Coins,
  e_r2a: Sparkles,
  e_r2b: Tag,
  e_r3a: Radar,
  e_r3b: Vault,
  e_r3c: Percent,
  e_r4a: Gem,
  e_r4b: Coins,
  e_r4c: Boxes,
  e_r4d: Scale,
  e_r5a: Crown,
  e_r5b: Atom,
  e_r5c: Diamond,
  e_r5d: Trophy,
};

function getSkillIcon(id: string) {
  return SKILL_ICON_MAP[id] ?? Sparkles;
}

const BRANCH_FOCUS: {
  id: 'all' | SkillBranchId;
  label: string;
  color: string;
  x: number;
  y: number;
  zoom: number;
}[] = [
  { id: 'all', label: 'Alle', color: '#E2E8F0', x: 0, y: 0, zoom: DEFAULT_ZOOM },
  { id: 'drill', label: 'Bohrer', color: '#F59E0B', x: 245, y: 245, zoom: 0.78 },
  { id: 'weapons', label: 'Waffen', color: '#F97316', x: -245, y: 245, zoom: 0.78 },
  { id: 'fleet', label: 'Flotte', color: '#38BDF8', x: -245, y: -245, zoom: 0.78 },
  { id: 'economy', label: 'Wirtschaft', color: '#10B981', x: 245, y: -245, zoom: 0.78 },
];

export const RadialSkillTree: React.FC<RadialSkillTreeProps> = ({
  gameState,
  onUpgradeSkill,
  onRespecSkills,
}) => {
  const [selectedId, setSelectedId] = useState<string>('root');
  const [activeFocus, setActiveFocus] = useState<'all' | SkillBranchId>('all');
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const nodeMap = useMemo(() => {
    const m = new Map<string, SkillNodeDef>();
    for (const n of SKILL_NODES) m.set(n.id, n);
    return m;
  }, []);

  const edges = useMemo(() => {
    const list: { from: SkillNodeDef; to: SkillNodeDef }[] = [];
    for (const node of SKILL_NODES) {
      for (const reqId of node.requires ?? []) {
        const parent = nodeMap.get(reqId);
        if (parent) list.push({ from: parent, to: node });
      }
    }
    return list;
  }, [nodeMap]);

  /** Collect all ancestor edges of the currently selected node to highlight its exact unlock path */
  const highlightedAncestors = useMemo(() => {
    const edgeKeys = new Set<string>();
    const nodeIds = new Set<string>([selectedId]);
    const queue = [selectedId];
    while (queue.length > 0) {
      const currId = queue.pop()!;
      const curr = nodeMap.get(currId);
      if (!curr?.requires) continue;
      for (const reqId of curr.requires) {
        edgeKeys.add(`${reqId}-${currId}`);
        if (!nodeIds.has(reqId)) {
          nodeIds.add(reqId);
          queue.push(reqId);
        }
      }
    }
    return { edgeKeys, nodeIds };
  }, [selectedId, nodeMap]);

  const unlockedCount = useMemo(
    () => SKILL_NODES.filter((n) => (gameState.skillNodes[n.id] ?? 0) > 0).length,
    [gameState.skillNodes],
  );
  const affordableCount = useMemo(
    () =>
      SKILL_NODES.filter((n) => {
        const r = gameState.skillNodes[n.id] ?? 0;
        return r < n.maxRank && isSkillUnlocked(gameState, n.id) && gameState.quantumCores >= getSkillCost(n.id, r);
      }).length,
    [gameState],
  );
  const spentCores = totalSpentSkillCores(gameState);

  const selected = nodeMap.get(selectedId) ?? SKILL_NODES[0];
  const SelectedIcon = getSkillIcon(selected.id);
  const selRank = gameState.skillNodes[selected.id] ?? 0;
  const selMaxed = selRank >= selected.maxRank;
  const selUnlocked = isSkillUnlocked(gameState, selected.id);
  const selCost = getSkillCost(selected.id, selRank);
  const selCanAfford = selUnlocked && !selMaxed && gameState.quantumCores >= selCost;
  const selMeta = SKILL_BRANCH_META[selected.branch];
  const selReqNodes = (selected.requires ?? [])
    .map((rid) => nodeMap.get(rid))
    .filter((n): n is SkillNodeDef => Boolean(n));

  const clampPan = (nx: number, ny: number, z: number = zoom) => {
    const limit = Math.max(520, Math.round(680 * z));
    return {
      x: Math.max(-limit, Math.min(limit, nx)),
      y: Math.max(-limit, Math.min(limit, ny)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = { dist: Math.max(10, dist), startZoom: zoom };
      dragRef.current.active = false;
      return;
    }

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZ = pinchRef.current.startZoom * (dist / pinchRef.current.dist);
      setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZ)));
      dragRef.current.moved = true;
      return;
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
    setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z * factor)));
  };

  const jumpToBranch = (focus: (typeof BRANCH_FOCUS)[number]) => {
    setActiveFocus(focus.id);
    setZoom(focus.zoom);
    setPan(clampPan(focus.x * focus.zoom, focus.y * focus.zoom, focus.zoom));
  };

  const selectAndCenterNode = (n: SkillNodeDef) => {
    setSelectedId(n.id);
    const nextZoom = Math.max(zoom, 0.78);
    setZoom(nextZoom);
    setPan(clampPan(-n.x * nextZoom, -n.y * nextZoom, nextZoom));
    if (n.branch !== 'core') setActiveFocus(n.branch);
  };

  const showNodeLabels = zoom >= 0.72;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Top Bar: Available Quantum Cores + Quick Stats */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono-nums text-emerald-400 font-bold text-sm">
            {formatNumber(gameState.quantumCores, 0)} K
          </span>
          <span className="text-[#475569]">·</span>
          <span className="font-mono-nums text-[#CBD5E1]">
            {unlockedCount}/{SKILL_NODES.length} aktiv
          </span>
          {affordableCount > 0 && (
            <>
              <span className="text-[#475569]">·</span>
              <span className="text-amber-400 font-semibold">{affordableCount} kaufbar</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z * 0.8))}
            className="w-8 h-8 rounded-lg bg-[#10151C] border border-[#252F3D] flex items-center justify-center text-[#CBD5E1] active:scale-95 cursor-pointer"
            aria-label="Herauszoomen"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => jumpToBranch(BRANCH_FOCUS[0])}
            className="w-8 h-8 rounded-lg bg-[#10151C] border border-[#252F3D] flex items-center justify-center text-amber-400 active:scale-95 cursor-pointer"
            aria-label="Zentrieren"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.24))}
            className="w-8 h-8 rounded-lg bg-[#10151C] border border-[#252F3D] flex items-center justify-center text-[#CBD5E1] active:scale-95 cursor-pointer"
            aria-label="Hineinzoomen"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Branch Focus Pills (one-tap jump right into each quadrant!) */}
      <div className="grid grid-cols-5 gap-1 p-1 bg-[#10151C] rounded-xl border border-[#252F3D]">
        {BRANCH_FOCUS.map((f) => {
          const active = activeFocus === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => jumpToBranch(f)}
              className={`min-h-[30px] px-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'bg-[#1C2634]' : 'text-[#94A3B8] hover:text-white'
              }`}
              style={active ? { color: f.color } : undefined}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Radial Star-Map */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="relative w-full h-[320px] sm:h-[380px] rounded-2xl border border-[#252F3D] bg-[#070A0F] overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(251,191,36,0.09) 0%, rgba(15,23,42,0.22) 45%, rgba(7,10,15,1) 100%)',
        }}
      >
        {/* World Layer transformed cleanly in CSS px so Lucide icons stay razor-sharp at any zoom! */}
        <div
          className="absolute left-1/2 top-1/2 origin-center will-change-transform"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* SVG Ring Guides & Prerequisite Lines */}
          <svg
            width="1500"
            height="1500"
            viewBox="-750 -750 1500 1500"
            className="absolute -left-[750px] -top-[750px] pointer-events-none"
          >
            {/* Concentric ring guides */}
            {RING_RADII.slice(1).map((r, i) => (
              <circle
                key={r}
                cx={0}
                cy={0}
                r={r}
                fill="none"
                stroke="#1E293B"
                strokeDasharray="6 10"
                strokeWidth={i === 4 ? 2.4 : 1.6}
              />
            ))}

            {/* Faint quadrant labels */}
            <text x={-480} y={-485} fill="#F59E0B" fontSize="34" fontWeight="800" textAnchor="middle" opacity="0.45">
              BOHRER
            </text>
            <text x={480} y={-485} fill="#F97316" fontSize="34" fontWeight="800" textAnchor="middle" opacity="0.45">
              WAFFEN
            </text>
            <text x={480} y={515} fill="#38BDF8" fontSize="34" fontWeight="800" textAnchor="middle" opacity="0.45">
              FLOTTE
            </text>
            <text x={-480} y={515} fill="#10B981" fontSize="34" fontWeight="800" textAnchor="middle" opacity="0.45">
              WIRTSCHAFT
            </text>

            {/* Prerequisite edges (highlight full path to selected node!) */}
            {edges.map(({ from, to }) => {
              const key = `${from.id}-${to.id}`;
              const fromOwned = (gameState.skillNodes[from.id] ?? 0) > 0;
              const toOwned = (gameState.skillNodes[to.id] ?? 0) > 0;
              const toUnlocked = isSkillUnlocked(gameState, to.id);
              const isAncestorEdge = highlightedAncestors.edgeKeys.has(key);
              const meta = SKILL_BRANCH_META[to.branch];

              const stroke = isAncestorEdge
                ? meta.color
                : toOwned
                ? meta.color
                : toUnlocked
                ? `${meta.color}AA`
                : fromOwned
                ? '#475569'
                : '#1E293B';
              const strokeWidth = isAncestorEdge ? 7 : toOwned ? 5.5 : toUnlocked ? 4 : 2.6;
              return (
                <line
                  key={key}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={!toUnlocked && !isAncestorEdge ? '8 8' : undefined}
                  opacity={isAncestorEdge ? 1 : toOwned ? 0.92 : toUnlocked ? 0.78 : 0.45}
                />
              );
            })}
          </svg>

          {/* Crisp HTML Icon Node Buttons */}
          {SKILL_NODES.map((node) => {
            const Icon = getSkillIcon(node.id);
            const rank = gameState.skillNodes[node.id] ?? 0;
            const maxed = rank >= node.maxRank;
            const unlocked = isSkillUnlocked(gameState, node.id);
            const cost = getSkillCost(node.id, rank);
            const affordable = unlocked && !maxed && gameState.quantumCores >= cost;
            const isSelected = node.id === selected.id;
            const isAncestor = highlightedAncestors.nodeIds.has(node.id);
            const meta = SKILL_BRANCH_META[node.branch];
            const sizePx = node.ring === 0 ? 84 : node.ring === 5 ? 70 : 62;
            const iconCls = node.ring === 0 ? 'w-9 h-9' : node.ring === 5 ? 'w-7 h-7' : 'w-6 h-6';

            return (
              <div
                key={node.id}
                className="absolute flex flex-col items-center"
                style={{
                  left: node.x,
                  top: node.y,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragRef.current.moved) {
                      setSelectedId(node.id);
                    }
                  }}
                  aria-label={node.name}
                  className={`relative rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                    affordable ? 'ring-4 ring-offset-2 ring-offset-[#070A0F]' : ''
                  }`}
                  style={{
                    width: sizePx,
                    height: sizePx,
                    backgroundColor: maxed
                      ? meta.color
                      : rank > 0
                      ? '#1C2634'
                      : unlocked
                      ? '#121924'
                      : '#0B0F15',
                    border: `${isSelected ? 5 : affordable ? 4 : 3}px solid ${
                      isSelected
                        ? '#FFFFFF'
                        : maxed
                        ? '#FFFFFF'
                        : affordable
                        ? meta.color
                        : rank > 0
                        ? meta.color
                        : isAncestor
                        ? '#94A3B8'
                        : unlocked
                        ? '#64748B'
                        : '#252F3D'
                    }`,
                    boxShadow: isSelected
                      ? `0 0 28px ${meta.color}`
                      : affordable
                      ? `0 0 20px ${meta.color}88`
                      : undefined,
                    opacity: unlocked || rank > 0 || isSelected || isAncestor ? 1 : 0.58,
                  }}
                >
                  <span style={{ color: maxed ? '#090C10' : unlocked || rank > 0 ? meta.color : '#64748B' }}>
                    <Icon className={iconCls} strokeWidth={2.2} />
                  </span>

                  {/* Tiny corner lock badge on locked nodes so missing prerequisites are obvious at a glance! */}
                  {!unlocked && rank === 0 && (
                    <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#0D1117] border-2 border-[#364458] flex items-center justify-center text-[#94A3B8]">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}

                  {/* Tiny corner rank / MAX badge on unlocked/owned nodes */}
                  {(rank > 0 || maxed) && (
                    <span
                      className="absolute -bottom-1.5 px-1.5 py-0.5 rounded-full font-mono-nums text-[12px] font-extrabold leading-none border border-[#070A0F]"
                      style={{
                        backgroundColor: maxed ? '#FFFFFF' : meta.color,
                        color: '#090C10',
                      }}
                    >
                      {maxed ? 'MAX' : `${rank}/${node.maxRank}`}
                    </span>
                  )}

                  {/* Tiny cost badge on unlocked unbought nodes */}
                  {unlocked && rank === 0 && (
                    <span
                      className="absolute -bottom-1.5 px-1.5 py-0.5 rounded-full font-mono-nums text-[11px] font-extrabold leading-none border border-[#070A0F]"
                      style={{
                        backgroundColor: affordable ? '#10B981' : '#1E293B',
                        color: affordable ? '#090C10' : '#CBD5E1',
                      }}
                    >
                      {formatNumber(cost, 0)}K
                    </span>
                  )}
                </button>

                {/* Crisp name label underneath when zoomed in or selected */}
                {(showNodeLabels || isSelected) && (
                  <span
                    className="mt-2 px-2 py-0.5 rounded-md bg-black/80 text-[13px] font-bold text-[#F1F5F9] whitespace-nowrap pointer-events-none border border-white/10"
                    style={isSelected ? { borderColor: meta.color } : undefined}
                  >
                    {node.name}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Tiny Legend */}
        <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/70 border border-white/10 text-[10px] text-[#94A3B8]">
          <span className="flex items-center gap-1"><Lock className="w-2.5 h-2.5" /> Gesperrt</span>
          <span className="text-white/25">·</span>
          <span>Ziehen &amp; Zoomen</span>
        </div>
      </div>

      {/* Selected Skill Inspector & Prerequisite Jump Card */}
      <div
        className="rounded-2xl border bg-[#151B23] p-3.5 transition-colors space-y-2.5"
        style={{ borderColor: selUnlocked || selRank > 0 ? `${selMeta.color}77` : '#334155' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className="w-11 h-11 rounded-xl bg-[#0D1117] border flex items-center justify-center shrink-0"
              style={{
                borderColor: selUnlocked || selRank > 0 ? `${selMeta.color}66` : '#252F3D',
                color: selUnlocked || selRank > 0 ? selMeta.color : '#64748B',
              }}
            >
              <SelectedIcon className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-[15px] text-[#F1F5F9] leading-tight">
                  {selected.name}
                </span>
                <span
                  className="font-mono-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0D1117]"
                  style={{ color: selMeta.color }}
                >
                  {selMeta.short} · Ring {selected.ring}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8] leading-snug">
                {selected.description}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-mono-nums">
                <span style={{ color: selMeta.color }} className="font-semibold">
                  {selected.effectLabel}
                </span>
                <span className="text-[#475569]">·</span>
                <span className="text-[#CBD5E1]">
                  Stufe {selRank}/{selected.maxRank}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!selCanAfford}
            onClick={() => onUpgradeSkill(selected.id)}
            className={`shrink-0 min-h-[50px] min-w-[96px] px-3 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              selMaxed
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default'
                : selCanAfford
                ? 'bg-emerald-500 text-[#090C10] hover:bg-emerald-400'
                : 'bg-[#0D1117] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
            }`}
          >
            {selMaxed ? (
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5" /> MAX</span>
            ) : !selUnlocked ? (
              <>
                <span className="flex items-center gap-1"><Lock className="w-3 h-3" /> Gesperrt</span>
                <span className="font-mono-nums text-[11px] mt-0.5">{formatNumber(selCost, 0)} K</span>
              </>
            ) : (
              <>
                <span>{selRank === 0 ? 'Freischalten' : 'Ausbauen'}</span>
                <span className="font-mono-nums text-[12px] mt-0.5">
                  {formatNumber(selCost, 0)} K
                </span>
              </>
            )}
          </button>
        </div>

        {/* Clear Prerequisite List (clickable pills jump right to the required node!) */}
        {selReqNodes.length > 0 && (
          <div
            className={`rounded-xl px-3 py-2 border text-[11px] ${
              selUnlocked
                ? 'bg-[#0D1117] border-white/5 text-[#94A3B8]'
                : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
            }`}
          >
            <div className="font-semibold mb-1.5 flex items-center gap-1.5">
              {selUnlocked ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                {selUnlocked
                  ? 'Voraussetzungen erfüllt'
                  : 'Gesperrt – schalte zuerst frei:'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selReqNodes.map((req) => {
                const reqMet = (gameState.skillNodes[req.id] ?? 0) > 0;
                const ReqIcon = getSkillIcon(req.id);
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => selectAndCenterNode(req)}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                      reqMet
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#0D1117] border-amber-400/50 text-amber-300 hover:bg-amber-500/15'
                    }`}
                  >
                    <ReqIcon className="w-3 h-3 shrink-0" />
                    <span>{req.name}</span>
                    {reqMet ? <Check className="w-3 h-3" /> : <Lock className="w-2.5 h-2.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Respec Bar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs text-[#94A3B8]">
          Investiert:{' '}
          <span className="font-mono-nums text-[#E8EEF5] font-semibold">
            {formatNumber(spentCores, 0)} Kerne
          </span>
        </span>
        <button
          type="button"
          disabled={spentCores <= 0}
          onClick={onRespecSkills}
          className="flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[#364458] bg-[#10151C] text-xs font-medium text-[#CBD5E1] hover:border-amber-500/60 disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Zurücksetzen (100%)
        </button>
      </div>
    </div>
  );
};
