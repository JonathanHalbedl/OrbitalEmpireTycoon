import React, { useEffect, useRef } from 'react';
import { DRONES, getCosmeticTheme } from '../game/catalog';
import { generateMeteorite, GeneratedMeteorite } from '../game/asteroidGenerator';
import { orbitalAudio } from '../game/audio';
import { formatNumber } from '../game/format';
import { getBossDamageSkillMultiplier } from '../game/engine';
import { drawEvolvingSpacecraft, drawHighCraftDrone, drawRelaySatellite } from '../game/shipRenderer';
import { DerivedStats, DroneId, GameState, MeteoriteMaterial, WeaponId } from '../game/types';

export interface SimDelta {
  credits: number;
  droneCredits: number;
  crystals: number;
  blocksDestroyed: number;
  goldDestroyed: number;
  crystalDestroyed: number;
  plasmaExplosions: number;
  taps: number;
  crits: number;
  highestHit: number;
  asteroidCleared: boolean;
  bossCleared: boolean;
  advanceLevel: boolean;
}

export interface LiveMeteoriteHUD {
  materialName: string;
  hp: number;
  maxHp: number;
  minedPct: number;
  glowColor: string;
  isWarping: boolean;
}

interface AsteroidCanvasProps {
  gameState: GameState;
  derived: DerivedStats;
  onSimBatch: (delta: SimDelta) => void;
  onLiveHUDUpdate: (hud: LiveMeteoriteHUD) => void;
  progressResetKey: number;
  upgradePulseKey?: number;
}

interface BeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  coreColor?: string;
  width: number;
  life: number;
  maxLife: number;
  style?: 'beam' | 'drill' | 'lance';
  phase: number;
  sourceKind?: 'ship' | 'sat' | 'drone';
  sideOffset?: number;
  forwardOffset?: number;
  satIndex?: number;
  satCount?: number;
  droneId?: string;
  hitLocalAngle?: number;
}

interface ChainFx {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
  seed: number;
  anchorShip?: boolean;
}

interface MortarFx {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  targetLocalAngle: number;
  progress: number;
  damage: number;
  color: string;
  smokeTimer: number;
  trail: { x: number; y: number }[];
}

interface ImpactFlareFx {
  localAngle: number;
  color: string;
  hotColor: string;
  size: number;
  life: number;
  maxLife: number;
}

interface ShockwaveFx {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth?: number;
}

interface ShardFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  initialSize: number;
  color: string;
  edgeColor: string;
  verts: { x: number; y: number }[];
  age: number;
  delay: number;
  maxAge: number;
  targetDroneId?: string;
}

interface SparkFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  streak?: boolean;
}

interface DustPuffFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface OreOrbFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
}

interface TapRippleFx {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

interface PhysicsShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  thrust: number;
  patrolAngle: number;
  weavePhase: number;
  initialized: boolean;
  trail: TrailPoint[];
  rcsTimer: number;
  rcsTurnDir: number;
  drillSpin: number;
  scannerAngle: number;
}

interface PhysicsDrone {
  id: string;
  type: DroneId;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  phase: 'mine' | 'return';
  timer: number;
  cooldown: number;
  orbitBias: number;
  trail: TrailPoint[];
}

const BASE_URL = import.meta.env.BASE_URL || '/';
const BACKDROP_URL = `${BASE_URL}src/assets/images/deep_space_backdrop_1798014958735.jpg`;

const METEORITE_URLS: Record<MeteoriteMaterial, string> = {
  iron: `${BASE_URL}src/assets/images/asteroid_iron_core_1798015680365.jpg`,
  gold: `${BASE_URL}src/assets/images/asteroid_gold_vein_1798015682527.jpg`,
  cryo: `${BASE_URL}src/assets/images/asteroid_cryo_crystal_1798015680923.jpg`,
  volcanic: `${BASE_URL}src/assets/images/asteroid_volcanic_magma_1798016051361.jpg`,
  copper: `${BASE_URL}src/assets/images/asteroid_copper_metal_1798016051113.jpg`,
  emerald: `${BASE_URL}src/assets/images/asteroid_emerald_geode_1798016052752.jpg`,
  quantum: `${BASE_URL}src/assets/images/asteroid_quantum_void_1798016051567.jpg`,
};

const BUF_SIZE = 512;
const BUF_HALF = BUF_SIZE / 2;
const BUF_ROCK_RADIUS = 196;
const SECTORS = 72;

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function makeRockVertices(seed: number, sides = 6): { x: number; y: number }[] {
  const verts: { x: number; y: number }[] = [];
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2;
    const jitter = 0.65 + (((Math.sin(seed * 127.1 + i * 31.7) * 43758.5453) % 1 + 1) % 1) * 0.45;
    verts.push({ x: Math.cos(ang) * jitter, y: Math.sin(ang) * jitter });
  }
  return verts;
}

/** Traces the live contiguous shrinking rim polygon in local meteorite coordinates (zero floating chunks!) */
function traceLiveRimPath(
  ctx: CanvasRenderingContext2D,
  rim: number[],
  radius: number,
  ax: number,
  ay: number,
) {
  const n = rim.length;
  if (n < 3) return;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = Math.max(0.01, rim[i]) * radius;
    const px = Math.cos(a) * r * ax;
    const py = Math.sin(a) * r * ay;
    if (i === 0) ctx.moveTo(px, py);
    else {
      const prevA = ((i - 1) / n) * Math.PI * 2;
      const prevR = Math.max(0.01, rim[i - 1]) * radius;
      const ppx = Math.cos(prevA) * prevR * ax;
      const ppy = Math.sin(prevA) * prevR * ay;
      ctx.quadraticCurveTo(ppx, ppy, (ppx + px) * 0.5, (ppy + py) * 0.5);
    }
  }
  ctx.closePath();
}

export const AsteroidCanvas: React.FC<AsteroidCanvasProps> = ({
  gameState,
  derived,
  onSimBatch,
  onLiveHUDUpdate,
  progressResetKey,
  upgradePulseKey = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(gameState);
  const derivedRef = useRef(derived);
  const onSimBatchRef = useRef(onSimBatch);
  const onLiveHUDRef = useRef(onLiveHUDUpdate);
  const upgradePulseTriggerRef = useRef(upgradePulseKey);

  stateRef.current = gameState;
  derivedRef.current = derived;
  onSimBatchRef.current = onSimBatch;
  onLiveHUDRef.current = onLiveHUDUpdate;

  // Clean offscreen photorealistic rock texture buffer + contiguous live rim & sector heat trackers
  const metBufRef = useRef<HTMLCanvasElement | null>(null);
  const metRef = useRef<GeneratedMeteorite | null>(null);
  const bufBakedForLevelRef = useRef<number>(-999);
  const bufBakedTextureReadyRef = useRef<boolean>(false);
  const rimRadiiRef = useRef<number[]>([]);
  const sectorHeatRef = useRef<number[]>([]);
  const currentLevelLoadedRef = useRef<number>(-1);
  const resetKeyRef = useRef<number>(progressResetKey);
  const spawnAnimRef = useRef<number>(0);

  const ensureBuffers = () => {
    if (!metBufRef.current) {
      const c = document.createElement('canvas');
      c.width = BUF_SIZE;
      c.height = BUF_SIZE;
      metBufRef.current = c;
    }
  };

  const resetRimRadii = (met: GeneratedMeteorite) => {
    const arr: number[] = [];
    const heat: number[] = [];
    for (let i = 0; i < SECTORS; i++) {
      const a = (i / SECTORS) * Math.PI * 2;
      const n1 = Math.sin(a * 3 + met.rotationSeed * 1.7) * 0.055;
      const n2 = Math.cos(a * 5 - met.rotationSeed * 2.9) * 0.038;
      const n3 = Math.sin(a * 9 + met.rotationSeed * 4.3) * 0.022;
      arr.push(Math.min(1, 0.94 + n1 + n2 + n3));
      heat.push(0);
    }
    rimRadiiRef.current = arr;
    sectorHeatRef.current = heat;
  };

  /** Bakes the full intact photorealistic rock + 3D directional lighting onto offscreen buffer */
  const bakeMeteoriteBuffer = (
    met: GeneratedMeteorite,
    tex: { img: HTMLImageElement; ready: boolean } | undefined,
  ) => {
    ensureBuffers();
    const bCanvas = metBufRef.current!;
    const bctx = bCanvas.getContext('2d')!;

    bctx.clearRect(0, 0, BUF_SIZE, BUF_SIZE);

    // Base dark solid rock fill across whole canvas so live clipping never shows blank spots
    const baseGrad = bctx.createRadialGradient(
      BUF_HALF - 56,
      BUF_HALF - 64,
      20,
      BUF_HALF,
      BUF_HALF,
      BUF_ROCK_RADIUS * 1.15,
    );
    baseGrad.addColorStop(0, met.shardEdgeColor);
    baseGrad.addColorStop(0.55, met.shardColor);
    baseGrad.addColorStop(1, '#090C10');
    bctx.fillStyle = baseGrad;
    bctx.fillRect(0, 0, BUF_SIZE, BUF_SIZE);

    const needsFilter =
      Math.abs(met.filterHue) >= 1 ||
      Math.abs(met.filterSat - 1) >= 0.03 ||
      Math.abs(Math.min(1.25, met.filterBright * 1.1) - 1) >= 0.03 ||
      Math.abs(Math.max(1.06, met.filterContrast) - 1) >= 0.03;

    if (tex?.ready) {
      bctx.save();
      bctx.translate(BUF_HALF, BUF_HALF);
      bctx.rotate(met.rotationSeed);
      if (needsFilter) {
        bctx.filter = `hue-rotate(${met.filterHue}deg) saturate(${met.filterSat.toFixed(2)}) brightness(${Math.min(1.25, met.filterBright * 1.1).toFixed(2)}) contrast(${Math.max(1.06, met.filterContrast).toFixed(2)})`;
      }
      const drawSz = BUF_ROCK_RADIUS * 2.55;
      bctx.globalCompositeOperation = 'screen';
      bctx.globalAlpha = 0.94;
      bctx.drawImage(tex.img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
      bctx.globalCompositeOperation = 'source-over';
      if (needsFilter) bctx.filter = 'none';
      bctx.restore();
    } else {
      // Tactile procedural crater surface fallback before image loads
      for (let i = 0; i < 28; i++) {
        const ang = i * 2.399 + met.rotationSeed;
        const rr = Math.sqrt(i / 28) * BUF_ROCK_RADIUS * 0.9;
        const cx = BUF_HALF + Math.cos(ang) * rr;
        const cy = BUF_HALF + Math.sin(ang) * rr;
        const cr = 12 + (i % 5) * 9;
        const cg = bctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, cr);
        cg.addColorStop(0, 'rgba(0,0,0,0.45)');
        cg.addColorStop(0.75, 'rgba(255,255,255,0.08)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        bctx.fillStyle = cg;
        bctx.beginPath();
        bctx.arc(cx, cy, cr, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // 3D directional spherical lighting (warm sunlit top-left, deep cool shadow bottom-right)
    const sphereShade = bctx.createRadialGradient(
      BUF_HALF - BUF_ROCK_RADIUS * 0.42,
      BUF_HALF - BUF_ROCK_RADIUS * 0.42,
      BUF_ROCK_RADIUS * 0.14,
      BUF_HALF + BUF_ROCK_RADIUS * 0.15,
      BUF_HALF + BUF_ROCK_RADIUS * 0.15,
      BUF_ROCK_RADIUS * 1.18,
    );
    sphereShade.addColorStop(0, 'rgba(255, 248, 232, 0.25)');
    sphereShade.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sphereShade.addColorStop(0.78, 'rgba(6, 10, 18, 0.42)');
    sphereShade.addColorStop(1, 'rgba(3, 6, 12, 0.72)');
    bctx.fillStyle = sphereShade;
    bctx.fillRect(0, 0, BUF_SIZE, BUF_SIZE);

    bufBakedForLevelRef.current = met.totalLevel;
    bufBakedTextureReadyRef.current = Boolean(tex?.ready);
  };

  /** Carves the meteorite monotonically from the outside inward, keeping visual rock mass strictly locked to remaining HP% */
  const carveOutsideIn = (
    localAngle: number,
    worldDmgFrac: number,
    bitePower: number,
    hpRatioAfter: number,
  ) => {
    const arr = rimRadiiRef.current;
    const heat = sectorHeatRef.current;
    if (arr.length !== SECTORS || heat.length !== SECTORS) return;

    if (hpRatioAfter <= 0) {
      for (let i = 0; i < SECTORS; i++) {
        arr[i] = 0;
        heat[i] = 1;
      }
      return;
    }

    const wrapped = ((localAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const sIdx = Math.floor((wrapped / (Math.PI * 2)) * SECTORS) % SECTORS;

    // Exact area-proportional target radius (area ∝ r² => 50% mined = 71% diameter, 68% mined = 57% diameter)
    // Tiny visual core floor of 0.11 only at >98.6% mined so the final glowing sliver remains visible until 100%!
    const targetR = Math.max(0.11, 0.94 * Math.sqrt(Math.max(0, hpRatioAfter)));

    // Heat lights up vividly right where each weapon hits, independent of damage percentage
    const span = Math.max(2, Math.min(8, Math.round(2.4 + bitePower * 1.9)));
    for (let off = -span; off <= span; off++) {
      const idx = (sIdx + off + SECTORS) % SECTORS;
      const tNorm = off / (span + 0.6);
      const lobe = Math.max(0, Math.cos(tNorm * (Math.PI / 2)));
      heat[idx] = Math.min(1, heat[idx] + lobe * (0.45 + bitePower * 0.22));
    }

    // Carve local crater strictly proportional to REAL HP lost (NO arbitrary floor that over-erodes small hits!)
    const hitAreaLoss = Math.max(0.0004, worldDmgFrac) * SECTORS * (0.94 * 0.94);
    let weightSum = 0;
    for (let off = -span; off <= span; off++) {
      const tNorm = off / (span + 0.6);
      weightSum += Math.max(0, Math.cos(tNorm * (Math.PI / 2)));
    }
    const localDepthBase = (hitAreaLoss / Math.max(1, weightSum)) / Math.max(0.22, targetR * 2);

    // Subtle localized dent so hits always carve right where the beam lands without outrunning real HP%
    const biteDepth = Math.min(targetR * 0.28, localDepthBase * (0.8 + bitePower * 0.22));
    for (let off = -span; off <= span; off++) {
      const idx = (sIdx + off + SECTORS) % SECTORS;
      const tNorm = off / (span + 0.6);
      const lobe = Math.max(0, Math.cos(tNorm * (Math.PI / 2)));
      const jag = 0.86 + Math.sin(idx * 2.7 + wrapped * 3.1) * 0.14;
      arr[idx] = Math.max(0.06, arr[idx] - biteDepth * lobe * jag);
    }

    // Clamp extreme local crevices/spikes so the rock stays a cohesive carved boulder
    const minSectorR = targetR * 0.62;
    const maxSectorR = Math.min(1.0, targetR * 1.24);
    const maxStep = Math.max(0.015, targetR * 0.085);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < SECTORS; i++) {
        const prev = arr[(i - 1 + SECTORS) % SECTORS];
        const next = arr[(i + 1) % SECTORS];
        const avgN = (prev + next) * 0.5;
        if (arr[i] - avgN > maxStep) arr[i] = avgN + maxStep;
        if (avgN - arr[i] > maxStep * 1.35) arr[i] = avgN - maxStep * 1.35;
      }
    }

    // Renormalize RMS radius EXACTLY to targetR so visual asteroid size ALWAYS matches real mined% (never gone at 68%!)
    let sumSq = 0;
    for (let i = 0; i < SECTORS; i++) {
      arr[i] = Math.max(minSectorR, Math.min(maxSectorR, arr[i]));
      sumSq += arr[i] * arr[i];
    }
    const rmsR = Math.sqrt(sumSq / SECTORS);
    if (rmsR > 0.001) {
      const scale = targetR / rmsR;
      for (let i = 0; i < SECTORS; i++) {
        arr[i] = Math.max(minSectorR, Math.min(1.0, arr[i] * scale));
      }
    }
  };

  const buildLevel = (level: number, metImgs?: Record<MeteoriteMaterial, { img: HTMLImageElement; ready: boolean }>) => {
    const d = derivedRef.current;
    const met = generateMeteorite(level, d.activeEvent, d.creditMultiplier, d.crystalMultiplier);
    metRef.current = met;
    resetRimRadii(met);
    currentLevelLoadedRef.current = level;
    spawnAnimRef.current = 1;
    bakeMeteoriteBuffer(met, metImgs?.[met.material]);
    onLiveHUDRef.current({
      materialName: met.materialName,
      hp: met.hp,
      maxHp: met.maxHp,
      minedPct: 0,
      glowColor: met.glowColor,
      isWarping: false,
    });
  };

  useEffect(() => {
    if (
      !metRef.current ||
      currentLevelLoadedRef.current !== gameState.totalLevel ||
      resetKeyRef.current !== progressResetKey
    ) {
      resetKeyRef.current = progressResetKey;
      buildLevel(gameState.totalLevel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.totalLevel, progressResetKey]);

  useEffect(() => {
    upgradePulseTriggerRef.current = upgradePulseKey;
  }, [upgradePulseKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ensureBuffers();

    const bgImg = new Image();
    bgImg.decoding = 'async';
    bgImg.fetchPriority = 'high';
    bgImg.src = BACKDROP_URL;
    let bgReady = false;
    bgImg.onload = () => {
      bgReady = true;
    };

    const metImgs = {} as Record<MeteoriteMaterial, { img: HTMLImageElement; ready: boolean }>;
    const allMats = Object.keys(METEORITE_URLS) as MeteoriteMaterial[];
    let disposed = false;
    const preloadTimers: number[] = [];
    const loadMaterialTexture = (mat: MeteoriteMaterial, highPriority = false) => {
      const entry = metImgs[mat];
      if (!entry || entry.img.src || disposed) return;
      entry.img.decoding = 'async';
      if (highPriority) entry.img.fetchPriority = 'high';
      entry.img.onload = () => {
        if (disposed) return;
        entry.ready = true;
        const cur = metRef.current;
        if (cur && cur.material === mat && !bufBakedTextureReadyRef.current && cur.hp >= cur.maxHp * 0.96) {
          bakeMeteoriteBuffer(cur, entry);
        }
      };
      entry.img.src = METEORITE_URLS[mat];
    };

    allMats.forEach((mat) => {
      metImgs[mat] = { img: new Image(), ready: false };
    });

    if (!metRef.current) {
      buildLevel(stateRef.current.totalLevel, metImgs);
    }

    // Load ONLY the active asteroid texture immediately so it never competes with other materials
    const activeMat = metRef.current?.material ?? 'iron';
    loadMaterialTexture(activeMat, true);

    // Preload the remaining 6 asteroid textures lazily after first paint so level switches stay instant
    const preloadTimer = window.setTimeout(() => {
      if (disposed) return;
      const others = allMats.filter((m) => m !== activeMat);
      others.forEach((mat, idx) => {
        const innerTimer = window.setTimeout(() => loadMaterialTexture(mat, false), idx * 180);
        preloadTimers.push(innerTimer);
      });
    }, 650);
    preloadTimers.push(preloadTimer);

    if (metRef.current && !bufBakedTextureReadyRef.current && metImgs[activeMat]?.ready) {
      bakeMeteoriteBuffer(metRef.current, metImgs[activeMat]);
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const ship: PhysicsShip = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      heading: 0,
      thrust: 0.3,
      patrolAngle: -0.68,
      weavePhase: 0,
      initialized: false,
      trail: [],
      rcsTimer: 0,
      rcsTurnDir: 0,
      drillSpin: 0,
      scannerAngle: 0,
    };

    let drones: PhysicsDrone[] = [];
    let metAngle = 0;
    let metRecoilX = 0;
    let metRecoilY = 0;
    let hitFlash = 0;
    let satAngle = Math.PI * 0.65;
    let sawAngle = 0;
    let warpTimer = 0;
    let shakePower = 0;
    let pointerActive = false;
    let pointerCooldown = 0;
    let lastPointerPos = { x: width / 2, y: height / 2 };
    let flushTimer = 0;
    let hudTimer = 0;
    let lastHandledPulse = upgradePulseTriggerRef.current;
    let shipUpgradeGlow = 0;
    let collectorFlash = 0;
    let chipMilestoneCounter = 0;

    const weaponTimers: Record<WeaponId, number> = {
      drill: 0,
      laser: 0,
      saws: 0,
      chain: 0,
      mortar: 0,
      satellite: 0,
    };

    const beams: BeamFx[] = [];
    const chains: ChainFx[] = [];
    const mortars: MortarFx[] = [];
    const impactFlares: ImpactFlareFx[] = [];
    const shockwaves: ShockwaveFx[] = [];
    const shards: ShardFx[] = [];
    const sparks: SparkFx[] = [];
    const dustPuffs: DustPuffFx[] = [];
    const oreOrbs: OreOrbFx[] = [];
    const tapRipples: TapRippleFx[] = [];
    const floats: FloatingText[] = [];

    const stars = Array.from({ length: 96 }, (_, i) => ({
      x: ((i * 73 + 11) % 100) / 100,
      y: ((i * 41 + 17) % 100) / 100,
      r: 0.5 + (i % 4) * 0.36,
      twinkle: i * 1.13,
      depth: 0.3 + (i % 3) * 0.35,
    }));

    const ambientDust = Array.from({ length: 26 }, (_, i) => ({
      x: ((i * 53 + 7) % 100) / 100,
      y: ((i * 89 + 23) % 100) / 100,
      vx: 0.004 + (i % 5) * 0.0022,
      vy: 0.001 + (i % 3) * 0.001,
      r: 1.1 + (i % 4) * 0.75,
      alpha: 0.14 + (i % 3) * 0.1,
    }));

    const pending: SimDelta = {
      credits: 0,
      droneCredits: 0,
      crystals: 0,
      blocksDestroyed: 0,
      goldDestroyed: 0,
      crystalDestroyed: 0,
      plasmaExplosions: 0,
      taps: 0,
      crits: 0,
      highestHit: 0,
      asteroidCleared: false,
      bossCleared: false,
      advanceLevel: false,
    };

    const getAvgRimNorm = () => {
      const arr = rimRadiiRef.current;
      if (arr.length === 0) return 1;
      let sum = 0;
      for (let i = 0; i < arr.length; i++) sum += arr[i];
      return Math.max(0.1, sum / arr.length);
    };

    const getRimAtLocalAngle = (localAng: number) => {
      const arr = rimRadiiRef.current;
      if (arr.length !== SECTORS) return 0.94;
      const wrapped = ((localAng % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const pos = (wrapped / (Math.PI * 2)) * SECTORS;
      const i0 = Math.floor(pos) % SECTORS;
      const i1 = (i0 + 1) % SECTORS;
      const f = pos - Math.floor(pos);
      return arr[i0] * (1 - f) + arr[i1] * f;
    };

    const getMetrics = () => {
      const cx = width / 2;
      // Offset center slightly upward so floating bottom dock never crowds the meteorite!
      const cy = height * 0.485;
      const minDim = Math.min(width, height);
      const metScale = metRef.current?.radiusScale ?? 1;
      const baseRadius = Math.max(82, Math.min(182, minDim * 0.3)) * metScale;
      const avgNorm = getAvgRimNorm();
      const effectiveRadius = baseRadius * (0.34 + 0.66 * avgNorm);
      const shipStandOff = effectiveRadius + Math.max(50, minDim * 0.13);
      return { cx, cy, baseRadius, effectiveRadius, avgNorm, shipStandOff, minDim };
    };

    const surfaceImpactPoint = (
      fromX: number,
      fromY: number,
      cx: number,
      cy: number,
      radius: number,
      spread = 0.22,
    ) => {
      const worldAng = Math.atan2(fromY - cy, fromX - cx) + (Math.random() - 0.5) * spread;
      const localAng = worldAng - metAngle;
      const met = metRef.current;
      const ax = met?.aspectX ?? 1;
      const ay = met?.aspectY ?? 1;
      const rNorm = Math.max(0.1, getRimAtLocalAngle(localAng));
      const lx = Math.cos(localAng) * rNorm * radius * ax;
      const ly = Math.sin(localAng) * rNorm * radius * ay;
      const cosM = Math.cos(metAngle);
      const sinM = Math.sin(metAngle);
      return {
        x: cx + metRecoilX + (lx * cosM - ly * sinM),
        y: cy + metRecoilY + (lx * sinM + ly * cosM),
        angle: localAng,
        rNorm,
      };
    };

    const syncDrones = (cx: number, cy: number, shipStandOff: number) => {
      const s = stateRef.current;
      const next: PhysicsDrone[] = [];
      DRONES.forEach((def, defIdx) => {
        const count = s.drones[def.id] ?? 0;
        const visualCount = Math.min(count, def.id === 'scout' ? 6 : 4);
        for (let i = 0; i < visualCount; i++) {
          const id = `${def.id}_${i}`;
          const existing = drones.find((d) => d.id === id);
          if (existing) {
            next.push(existing);
          } else {
            const ang = (defIdx * 1.3 + i * ((Math.PI * 2) / Math.max(1, visualCount))) % (Math.PI * 2);
            next.push({
              id,
              type: def.id,
              color: def.color,
              x: cx + Math.cos(ang) * (shipStandOff + 24),
              y: cy + Math.sin(ang) * (shipStandOff + 24),
              vx: 0,
              vy: 0,
              heading: ang + Math.PI / 2,
              phase: 'mine',
              timer: 1.5 + Math.random() * 2.2,
              cooldown: 0.35 + Math.random() * 0.45,
              orbitBias: Math.random() < 0.5 ? 1 : -1,
              trail: [],
            });
          }
        }
      });
      drones = next;
    };

    const spawnShards = (
      x: number,
      y: number,
      color: string,
      edgeColor: string,
      count: number,
      speed = 115,
      targetDroneId?: string,
    ) => {
      for (let i = 0; i < count; i++) {
        if (shards.length > 90) shards.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.7);
        const sz = 3.2 + Math.random() * 5.2;
        shards.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          size: sz,
          initialSize: sz,
          color,
          edgeColor,
          verts: makeRockVertices(Math.random() * 100, 5 + (i % 3)),
          age: 0,
          delay: 0.12 + Math.random() * 0.18,
          maxAge: 1.5,
          targetDroneId,
        });
      }
    };

    const spawnSparks = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 140,
      normalAngle?: number,
      spread = Math.PI * 0.9,
    ) => {
      for (let i = 0; i < count; i++) {
        if (sparks.length > 240) sparks.shift();
        const ang =
          normalAngle !== undefined
            ? normalAngle + (Math.random() - 0.5) * spread
            : Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.9);
        const maxLife = 0.2 + Math.random() * 0.28;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.2 + Math.random() * 1.9,
          life: maxLife,
          maxLife,
          color,
          streak: true,
        });
      }
    };

    const spawnImpactFlare = (localAngle: number, color: string, size = 18, maxLife = 0.42) => {
      if (impactFlares.length > 48) impactFlares.shift();
      impactFlares.push({
        localAngle,
        color,
        hotColor: '#FFFFFF',
        size,
        life: maxLife,
        maxLife,
      });
    };

    const spawnDust = (x: number, y: number, color: string, count = 2) => {
      for (let i = 0; i < count; i++) {
        if (dustPuffs.length > 60) dustPuffs.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = 18 + Math.random() * 34;
        const maxLife = 0.55 + Math.random() * 0.35;
        dustPuffs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 4,
          maxR: 16 + Math.random() * 14,
          life: maxLife,
          maxLife,
          color,
        });
      }
    };

    const spawnOreOrbs = (x: number, y: number, color: string, count = 1) => {
      for (let i = 0; i < count; i++) {
        if (oreOrbs.length > 36) oreOrbs.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 85;
        oreOrbs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 3 + Math.random() * 2,
          age: 0,
          maxAge: 1.2,
        });
      }
    };

    const addFloatText = (x: number, y: number, text: string, color: string, scale = 1) => {
      if (floats.length > 22) floats.shift();
      floats.push({
        x: x + (Math.random() - 0.5) * 18,
        y,
        vy: -42 - Math.random() * 18,
        text,
        color,
        scale,
        life: 0.82,
        maxLife: 0.82,
      });
    };

    const applyDamageToMeteorite = (
      rawDamage: number,
      impactX: number,
      impactY: number,
      impactAngle: number,
      options: {
        isTap?: boolean;
        isDrone?: boolean;
        droneId?: string;
        color?: string;
        weaponKind?: WeaponId;
      } = {},
    ) => {
      const met = metRef.current;
      if (!met || met.hp <= 0 || warpTimer > 0) return;

      const d = derivedRef.current;
      const s = stateRef.current;
      const { cx, cy } = getMetrics();

      const bossMult = met.isBoss
        ? (1 + s.shipModules.hullArmor * 0.1) * getBossDamageSkillMultiplier(s)
        : 1;
      const isCrit = Math.random() < d.critChance;
      const dmg = Math.max(1, rawDamage * bossMult * (isCrit ? d.critMultiplier : 1));
      if (isCrit && options.isTap) pending.crits += 1;
      if (dmg > pending.highestHit) pending.highestHit = dmg;

      const applied = Math.min(met.hp, dmg);
      met.hp -= applied;
      const dmgFrac = applied / Math.max(1, met.maxHp);
      const hpRatioNow = Math.max(0, met.hp / Math.max(1, met.maxHp));

      // Carve meteorite monotonically from the outside inward (zero leftover floating rubble!)
      const bitePower =
        options.weaponKind === 'mortar'
          ? 2.2
          : options.weaponKind === 'satellite'
          ? 1.9
          : options.isTap
          ? 1.25
          : options.weaponKind === 'saws'
          ? 0.65
          : 0.9;
      carveOutsideIn(impactAngle, dmgFrac, bitePower, hpRatioNow);

      // Continuous chip-mining credit reward
      const chipCredits = dmgFrac * met.totalCreditReward;
      pending.credits += chipCredits;
      if (options.isDrone) pending.droneCredits += chipCredits;

      // Track structural chunks mined for Daily & Milestone quests
      chipMilestoneCounter += applied / met.maxHp;
      if (chipMilestoneCounter >= 0.08) {
        const chunks = Math.floor(chipMilestoneCounter / 0.08);
        chipMilestoneCounter -= chunks * 0.08;
        pending.blocksDestroyed += chunks;
        if (met.material === 'gold') pending.goldDestroyed += chunks;
        if (met.material === 'cryo' || met.material === 'emerald' || met.material === 'quantum') {
          pending.crystalDestroyed += chunks;
        }
        if (options.weaponKind === 'mortar') pending.plasmaExplosions += 1;
      }

      // Crunchy tactile recoil, surface molten hotspot & hit glow
      const pushAng = Math.atan2(cy - impactY, cx - impactX);
      metRecoilX += Math.cos(pushAng) * (options.isTap ? 2.2 : 0.36);
      metRecoilY += Math.sin(pushAng) * (options.isTap ? 2.2 : 0.36);
      if (options.isTap || isCrit) hitFlash = Math.min(1, hitFlash + 0.42);
      if (options.isTap || isCrit || options.weaponKind === 'mortar' || options.weaponKind === 'satellite') {
        spawnImpactFlare(
          impactAngle,
          isCrit ? '#FB923C' : options.color ?? met.coreOuterColor,
          options.weaponKind === 'mortar' ? 32 : options.weaponKind === 'satellite' ? 28 : isCrit ? 24 : 18,
          options.weaponKind === 'mortar' ? 0.56 : 0.4,
        );
      } else if (Math.random() < 0.65) {
        spawnImpactFlare(impactAngle, options.color ?? met.coreOuterColor, 14, 0.3);
      }

      if (options.isTap || isCrit) {
        if (isCrit) {
          orbitalAudio.playBlockBreak(met.material === 'cryo' || met.material === 'emerald' || met.material === 'quantum');
        }
        addFloatText(
          impactX,
          impactY - 14,
          isCrit ? `${formatNumber(dmg)}!` : formatNumber(dmg),
          isCrit ? '#F97316' : options.color ?? '#F8FAFC',
          isCrit ? 1.18 : 0.94,
        );
      }

      // Carved rock chunks get pulled straight into the ship (or mining drone) and vanish on collection!
      if (Math.random() < (options.isTap ? 0.95 : 0.42)) {
        spawnShards(
          impactX,
          impactY,
          met.shardColor,
          met.shardEdgeColor,
          options.isTap ? 3 : 1,
          95,
          options.droneId,
        );
        spawnDust(impactX, impactY, met.shardEdgeColor, options.isTap ? 1 : 1);
      }
      if (Math.random() < (options.isTap ? 0.72 : 0.24)) {
        spawnOreOrbs(impactX, impactY, met.material === 'cryo' ? '#38BDF8' : met.material === 'emerald' ? '#34D399' : '#FBBF24', options.isTap ? 2 : 1);
      }

      // Meteorite completely mined away — vacuum all final core pieces into the ship!
      if (met.hp <= 0) {
        met.hp = 0;
        warpTimer = 1.12;
        pending.asteroidCleared = true;
        if (met.isBoss) pending.bossCleared = true;
        pending.blocksDestroyed += 4;
        pending.credits += met.clearBonusCredits;
        pending.crystals += met.clearBonusCrystals;
        pending.advanceLevel = true;

        spawnShards(cx, cy, met.shardColor, met.shardEdgeColor, 26, 210);
        spawnSparks(cx, cy, met.coreHotColor, 34, 225);
        spawnDust(cx, cy, met.coreOuterColor, 8);
        spawnOreOrbs(cx, cy, '#FBBF24', 10);
        spawnOreOrbs(cx, cy, '#38BDF8', 5);
        shockwaves.push({
          x: cx,
          y: cy,
          maxRadius: Math.max(width, height) * 0.6,
          color: met.coreOuterColor,
          life: 0.78,
          maxLife: 0.78,
          lineWidth: 6,
        });
        shockwaves.push({
          x: cx,
          y: cy,
          maxRadius: Math.max(width, height) * 0.4,
          color: met.coreHotColor,
          life: 0.52,
          maxLife: 0.52,
          lineWidth: 3.2,
        });
        shakePower = Math.max(shakePower, 14);
        addFloatText(cx, cy - 18, `ZERLEGT +${formatNumber(met.clearBonusCredits)}`, '#10B981', 1.32);
        addFloatText(cx, cy + 16, `+${met.clearBonusCrystals} Kristalle`, '#38BDF8', 1.08);
        orbitalAudio.playLevelClear();
      }
    };

    const flushPending = () => {
      if (
        pending.credits > 0 ||
        pending.crystals > 0 ||
        pending.blocksDestroyed > 0 ||
        pending.taps > 0 ||
        pending.asteroidCleared
      ) {
        onSimBatchRef.current({ ...pending });
        pending.credits = 0;
        pending.droneCredits = 0;
        pending.crystals = 0;
        pending.blocksDestroyed = 0;
        pending.goldDestroyed = 0;
        pending.crystalDestroyed = 0;
        pending.plasmaExplosions = 0;
        pending.taps = 0;
        pending.crits = 0;
        pending.highestHit = 0;
        pending.asteroidCleared = false;
        pending.bossCleared = false;
        pending.advanceLevel = false;
      }
    };

    const shipMuzzlePos = (sideOffset = 0, forwardOffset = 22) => {
      const sideAng = ship.heading + Math.PI / 2;
      return {
        x: ship.x + Math.cos(ship.heading) * forwardOffset + Math.cos(sideAng) * sideOffset,
        y: ship.y + Math.sin(ship.heading) * forwardOffset + Math.sin(sideAng) * sideOffset,
      };
    };

    const fireBohrBoost = (tapX?: number, tapY?: number) => {
      const met = metRef.current;
      if (!met || met.hp <= 0 || warpTimer > 0) return;

      const { cx, cy, baseRadius } = getMetrics();
      const d = derivedRef.current;
      const cosmetic = getCosmeticTheme(stateRef.current.activeCosmetic);
      const drillLvl = stateRef.current.shipModules.drillPower ?? 0;
      const muzzle = shipMuzzlePos(0, 22 + Math.min(10, drillLvl * 0.3));
      const hit = surfaceImpactPoint(ship.x, ship.y, cx, cy, baseRadius, 0.24);

      if (tapX !== undefined && tapY !== undefined) {
        tapRipples.push({ x: tapX, y: tapY, color: cosmetic.beamColor, life: 0.42, maxLife: 0.42 });
      }

      const forwardOff = 22 + Math.min(10, drillLvl * 0.3);
      beams.push({
        x1: muzzle.x,
        y1: muzzle.y,
        x2: hit.x,
        y2: hit.y,
        color: cosmetic.beamColor,
        coreColor: '#FFFFFF',
        width: 5.0 + Math.min(4.2, drillLvl * 0.1),
        life: 0.2,
        maxLife: 0.2,
        style: 'drill',
        phase: Math.random() * Math.PI * 2,
        sourceKind: 'ship',
        sideOffset: 0,
        forwardOffset: forwardOff,
        hitLocalAngle: hit.angle,
      });
      shockwaves.push({
        x: hit.x,
        y: hit.y,
        maxRadius: 30 + Math.min(22, drillLvl * 0.5),
        color: cosmetic.beamColor,
        life: 0.26,
        maxLife: 0.26,
        lineWidth: 2.5,
      });
      const outNormal = Math.atan2(hit.y - cy, hit.x - cx);
      spawnSparks(hit.x, hit.y, cosmetic.beamColor, 10, 185, outNormal, Math.PI * 0.85);
      pending.taps += 1;
      orbitalAudio.playTap(false);
      applyDamageToMeteorite(d.tapDamage, hit.x, hit.y, hit.angle, {
        isTap: true,
        color: cosmetic.beamColor,
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      orbitalAudio.unlock();
      const rect = canvas.getBoundingClientRect();
      lastPointerPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      pointerActive = true;
      pointerCooldown = 0.13;
      fireBohrBoost(lastPointerPos.x, lastPointerPos.y);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerActive) return;
      const rect = canvas.getBoundingClientRect();
      lastPointerPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onPointerUp = () => {
      pointerActive = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const drawOrbitalRing = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tilt: number,
      color: string,
      half: 'back' | 'front',
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      if (half === 'back') ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
      else ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
      ctx.stroke();

      ctx.strokeStyle = color.replace(/[\d.]+\)$/, '0.13)');
      ctx.lineWidth = 16;
      ctx.beginPath();
      if (half === 'back') ctx.ellipse(0, 0, rx * 1.07, ry * 1.07, 0, Math.PI, Math.PI * 2);
      else ctx.ellipse(0, 0, rx * 1.07, ry * 1.07, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now / 1000;

      const s = stateRef.current;
      const d = derivedRef.current;
      const met = metRef.current;

      const { cx, cy, baseRadius, shipStandOff, minDim } = getMetrics();
      const cosmetic = getCosmeticTheme(s.activeCosmetic);
      syncDrones(cx, cy, shipStandOff);

      if (!ship.initialized) {
        ship.x = cx - shipStandOff * 0.85;
        ship.y = cy - shipStandOff * 0.52;
        ship.heading = Math.atan2(cy - ship.y, cx - ship.x);
        ship.initialized = true;
      }

      if (upgradePulseTriggerRef.current !== lastHandledPulse) {
        lastHandledPulse = upgradePulseTriggerRef.current;
        shipUpgradeGlow = 1;
        shockwaves.push({
          x: ship.x,
          y: ship.y,
          maxRadius: 56,
          color: '#FBBF24',
          life: 0.45,
          maxLife: 0.45,
          lineWidth: 2.8,
        });
        spawnSparks(ship.x, ship.y, '#FDE047', 14, 125);
      }
      if (shipUpgradeGlow > 0) shipUpgradeGlow = Math.max(0, shipUpgradeGlow - dt * 2.0);
      if (collectorFlash > 0) collectorFlash = Math.max(0, collectorFlash - dt * 3.8);
      if (spawnAnimRef.current > 0) spawnAnimRef.current = Math.max(0, spawnAnimRef.current - dt * 1.85);
      if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 4.5);

      // Cool down freshly carved rim heat smoothly so mined edges glow then darken into crust
      const heatArr = sectorHeatRef.current;
      for (let i = 0; i < heatArr.length; i++) {
        if (heatArr[i] > 0) heatArr[i] = Math.max(0, heatArr[i] - dt * 0.88);
      }

      if (met) {
        metAngle += dt * met.rotationSpeed;
        if (bufBakedForLevelRef.current !== met.totalLevel) {
          loadMaterialTexture(met.material, true);
          bakeMeteoriteBuffer(met, metImgs[met.material]);
        }
      }
      metRecoilX *= Math.pow(0.0015, dt);
      metRecoilY *= Math.pow(0.0015, dt);
      satAngle -= dt * 0.28 * d.orbitSpeedMultiplier;
      sawAngle += dt * 2.2 * d.orbitSpeedMultiplier;
      ship.drillSpin += dt * (4.2 + (s.shipModules.drillPower ?? 0) * 0.26);
      ship.scannerAngle += dt * 3.8;

      // === 2D PHYSICS AUTOPILOT ===
      ship.patrolAngle += dt * (0.24 + 0.07 * d.orbitSpeedMultiplier);
      ship.weavePhase += dt * 0.85;
      const hoverDist = shipStandOff + Math.sin(ship.weavePhase) * 14;
      const desiredAngle = ship.patrolAngle + Math.sin(ship.weavePhase * 0.6) * 0.16;
      const desiredX = Math.max(40, Math.min(width - 40, cx + Math.cos(desiredAngle) * hoverDist));
      const desiredY = Math.max(76, Math.min(height - 108, cy + Math.sin(desiredAngle) * hoverDist));

      const toDx = desiredX - ship.x;
      const toDy = desiredY - ship.y;
      const distGoal = Math.hypot(toDx, toDy);
      const maxSpeed = 128 + 24 * d.orbitSpeedMultiplier;
      const goalSpeed = distGoal > 95 ? maxSpeed : maxSpeed * (distGoal / 95);
      const gvx = distGoal > 2 ? (toDx / distGoal) * goalSpeed : 0;
      const gvy = distGoal > 2 ? (toDy / distGoal) * goalSpeed : 0;

      let ax = (gvx - ship.vx) * 2.5;
      let ay = (gvy - ship.vy) * 2.5;

      const fmx = ship.x - cx;
      const fmy = ship.y - cy;
      const dm = Math.hypot(fmx, fmy);
      const safeMinR = baseRadius * Math.max(0.24, getAvgRimNorm()) + 40;
      if (dm < safeMinR && dm > 0.1) {
        const push = (safeMinR - dm) * 14;
        ax += (fmx / dm) * push;
        ay += (fmy / dm) * push;
      }

      ship.vx += ax * dt;
      ship.vy += ay * dt;
      const spd = Math.hypot(ship.vx, ship.vy);
      if (spd > maxSpeed) {
        ship.vx = (ship.vx / spd) * maxSpeed;
        ship.vy = (ship.vy / spd) * maxSpeed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;

      const desiredHeading = Math.atan2(cy - ship.y, cx - ship.x);
      const diffAng = normalizeAngle(desiredHeading - ship.heading);
      ship.heading += diffAng * Math.min(1, dt * 6.5);

      const accelMag = Math.hypot(ax, ay);
      ship.thrust = Math.min(1, Math.max(0.16, (spd / maxSpeed) * 0.72 + accelMag / 240));
      ship.rcsTurnDir = Math.abs(diffAng) > 0.1 ? Math.sign(diffAng) : 0;

      ship.trail.push({
        x: ship.x - Math.cos(ship.heading) * 16,
        y: ship.y - Math.sin(ship.heading) * 16,
        life: 0.45 + Math.min(0.26, (s.shipModules.thrusters ?? 0) * 0.01),
      });
      if (ship.trail.length > 32) ship.trail.shift();
      for (let i = ship.trail.length - 1; i >= 0; i--) {
        ship.trail[i].life -= dt;
        if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
      }

      ship.rcsTimer -= dt;
      if (ship.rcsTimer <= 0 && (Math.abs(diffAng) > 0.14 || accelMag > 95)) {
        ship.rcsTimer = 0.095;
        const sideAng = ship.heading + (ship.rcsTurnDir >= 0 ? -Math.PI / 2 : Math.PI / 2);
        sparks.push({
          x: ship.x + Math.cos(sideAng) * 9,
          y: ship.y + Math.sin(sideAng) * 9,
          vx: Math.cos(sideAng) * 38 + ship.vx * 0.2,
          vy: Math.sin(sideAng) * 38 + ship.vy * 0.2,
          r: 2.3,
          life: 0.28,
          maxLife: 0.28,
          color: 'rgba(203, 213, 225, 0.55)',
        });
      }

      // Warp transition or active mining
      if (warpTimer > 0) {
        warpTimer -= dt;
        if (warpTimer <= 0) {
          const nextLvl = s.totalLevel + 1;
          buildLevel(nextLvl, metImgs);
        }
      } else if (met && met.hp > 0) {
        if (pointerActive) {
          pointerCooldown -= dt;
          if (pointerCooldown <= 0) {
            pointerCooldown = 0.14;
            fireBohrBoost(lastPointerPos.x, lastPointerPos.y);
          }
        }

        const drillLvl = s.shipModules.drillPower ?? 0;
        const mainMuzzle = shipMuzzlePos(0, 22 + Math.min(10, drillLvl * 0.3));

        // 1. Bohrlanze
        if (s.weapons.drill > 0) {
          weaponTimers.drill -= dt;
          if (weaponTimers.drill <= 0) {
            const cd = d.weaponCooldowns.drill;
            weaponTimers.drill = cd;
            const forwardOff = 22 + Math.min(10, drillLvl * 0.3);
            const hit = surfaceImpactPoint(ship.x, ship.y, cx, cy, baseRadius, 0.18);
            const outNorm = Math.atan2(hit.y - cy, hit.x - cx);
            beams.push({
              x1: mainMuzzle.x,
              y1: mainMuzzle.y,
              x2: hit.x,
              y2: hit.y,
              color: cosmetic.beamColor,
              coreColor: '#FEF08A',
              width: 3.0 + Math.min(4.2, s.weapons.drill * 0.12),
              life: 0.19,
              maxLife: 0.19,
              style: 'drill',
              phase: Math.random() * Math.PI * 2,
              sourceKind: 'ship',
              sideOffset: 0,
              forwardOffset: forwardOff,
              hitLocalAngle: hit.angle,
            });
            spawnSparks(hit.x, hit.y, cosmetic.beamColor, 3 + (s.weapons.drill >= 10 ? 2 : 0), 145, outNorm, Math.PI * 0.8);
            orbitalAudio.playDrillHit();
            applyDamageToMeteorite(d.weaponDps.drill * cd, hit.x, hit.y, hit.angle, {
              color: cosmetic.beamColor,
              weaponKind: 'drill',
            });
          }
        }

        // 2. Bergbaulaser
        if (s.weapons.laser > 0) {
          weaponTimers.laser -= dt;
          if (weaponTimers.laser <= 0) {
            const cd = d.weaponCooldowns.laser;
            weaponTimers.laser = cd;
            const leftMuzzle = shipMuzzlePos(-12, 12);
            const rightMuzzle = shipMuzzlePos(12, 12);
            const hit = surfaceImpactPoint(ship.x, ship.y, cx, cy, baseRadius, 0.28);
            const outNorm = Math.atan2(hit.y - cy, hit.x - cx);
            const bW = 2.9 + Math.min(3.5, s.weapons.laser * 0.1);
            beams.push({
              x1: leftMuzzle.x,
              y1: leftMuzzle.y,
              x2: hit.x,
              y2: hit.y,
              color: '#38BDF8',
              coreColor: '#E0F2FE',
              width: bW,
              life: 0.3,
              maxLife: 0.3,
              style: 'beam',
              phase: 0,
              sourceKind: 'ship',
              sideOffset: -12,
              forwardOffset: 12,
              hitLocalAngle: hit.angle,
            });
            beams.push({
              x1: rightMuzzle.x,
              y1: rightMuzzle.y,
              x2: hit.x,
              y2: hit.y,
              color: '#38BDF8',
              coreColor: '#E0F2FE',
              width: bW,
              life: 0.3,
              maxLife: 0.3,
              style: 'beam',
              phase: Math.PI,
              sourceKind: 'ship',
              sideOffset: 12,
              forwardOffset: 12,
              hitLocalAngle: hit.angle,
            });
            spawnSparks(hit.x, hit.y, '#7DD3FC', 6, 175, outNorm, Math.PI * 0.9);
            orbitalAudio.playLaserHit();
            applyDamageToMeteorite(d.weaponDps.laser * cd, hit.x, hit.y, hit.angle, {
              color: '#38BDF8',
              weaponKind: 'laser',
            });
          }
        }

        // 3. Orbit-Sägen
        if (s.weapons.saws > 0) {
          weaponTimers.saws -= dt;
          if (weaponTimers.saws <= 0) {
            const cd = d.weaponCooldowns.saws;
            weaponTimers.saws = cd;
            const sawCount = Math.min(5, 1 + Math.floor(s.weapons.saws / 5));
            for (let i = 0; i < sawCount; i++) {
              const worldA = sawAngle + (i * Math.PI * 2) / sawCount;
              const localA = worldA - metAngle;
              const rNorm = Math.max(0.1, getRimAtLocalAngle(localA));
              const sawR = baseRadius * rNorm;
              const sx = cx + metRecoilX + Math.cos(worldA) * sawR;
              const sy = cy + metRecoilY + Math.sin(worldA) * sawR;
              // Tangent grinding spark shower flying behind the spinning blade!
              spawnSparks(sx, sy, '#FB923C', 4, 155, worldA - Math.PI * 0.58, 0.72);
              orbitalAudio.playSawGrind();
              applyDamageToMeteorite((d.weaponDps.saws * cd) / sawCount, sx, sy, localA, {
                color: '#F59E0B',
                weaponKind: 'saws',
              });
            }
          }
        }

        // 4. Kettenblitz
        if (s.weapons.chain > 0) {
          weaponTimers.chain -= dt;
          if (weaponTimers.chain <= 0) {
            const cd = d.weaponCooldowns.chain;
            weaponTimers.chain = cd;
            const start = surfaceImpactPoint(ship.x, ship.y, cx, cy, baseRadius, 0.3);
            const outNorm = Math.atan2(start.y - cy, start.x - cx);
            const pts = [{ x: ship.x, y: ship.y }, { x: start.x, y: start.y }];
            const branches = 2 + Math.min(4, Math.floor(s.weapons.chain / 5));
            let lastAng = start.angle + metAngle;
            for (let j = 0; j < branches; j++) {
              lastAng += (Math.random() - 0.5) * 1.1;
              const rNorm = getRimAtLocalAngle(lastAng - metAngle);
              const rr = baseRadius * rNorm * (0.45 + Math.random() * 0.52);
              pts.push({
                x: cx + metRecoilX + Math.cos(lastAng) * rr,
                y: cy + metRecoilY + Math.sin(lastAng) * rr,
              });
            }
            chains.push({
              points: pts,
              color: '#22D3EE',
              life: 0.28,
              maxLife: 0.28,
              seed: Math.random() * 1000,
              anchorShip: true,
            });
            spawnSparks(start.x, start.y, '#67E8F9', 8, 195, outNorm, Math.PI);
            orbitalAudio.playChainLightning();
            applyDamageToMeteorite(d.weaponDps.chain * cd, start.x, start.y, start.angle, {
              color: '#22D3EE',
              weaponKind: 'chain',
            });
          }
        }

        // 5. Plasma-Mörser
        if (s.weapons.mortar > 0) {
          weaponTimers.mortar -= dt;
          if (weaponTimers.mortar <= 0) {
            const cd = d.weaponCooldowns.mortar;
            weaponTimers.mortar = cd;
            const hit = surfaceImpactPoint(ship.x, ship.y, cx, cy, baseRadius, 0.55);
            mortars.push({
              sx: ship.x,
              sy: ship.y,
              tx: hit.x,
              ty: hit.y,
              targetLocalAngle: hit.angle,
              progress: 0,
              damage: d.weaponDps.mortar * cd,
              color: '#F97316',
              smokeTimer: 0,
              trail: [{ x: ship.x, y: ship.y }],
            });
            orbitalAudio.playMortarLaunch();
          }
        }

        // 6. Satelliten-Geschütz
        if (s.weapons.satellite > 0) {
          weaponTimers.satellite -= dt;
          if (weaponTimers.satellite <= 0) {
            const cd = d.weaponCooldowns.satellite;
            weaponTimers.satellite = cd;
            const satCount = Math.min(3, 1 + Math.floor(s.weapons.satellite / 15));
            for (let i = 0; i < satCount; i++) {
              const sa = satAngle + (i * Math.PI * 2) / satCount;
              const satX = cx + Math.cos(sa) * (shipStandOff + 26);
              const satY = cy + Math.sin(sa) * (shipStandOff + 26);
              const hit = surfaceImpactPoint(satX, satY, cx, cy, baseRadius, 0.14);
              const outNorm = Math.atan2(hit.y - cy, hit.x - cx);
              beams.push({
                x1: satX,
                y1: satY,
                x2: hit.x,
                y2: hit.y,
                color: '#10B981',
                coreColor: '#D1FAE5',
                width: 5.4 + Math.min(4.2, s.weapons.satellite * 0.14),
                life: 0.36,
                maxLife: 0.36,
                style: 'lance',
                phase: i * 1.4,
                sourceKind: 'sat',
                satIndex: i,
                satCount,
                hitLocalAngle: hit.angle,
              });
              shockwaves.push({ x: hit.x, y: hit.y, maxRadius: 50, color: '#10B981', life: 0.34, maxLife: 0.34, lineWidth: 3.0 });
              spawnSparks(hit.x, hit.y, '#34D399', 10, 195, outNorm, Math.PI * 0.85);
              orbitalAudio.playSatelliteLance();
              applyDamageToMeteorite((d.weaponDps.satellite * cd) / satCount, hit.x, hit.y, hit.angle, {
                color: '#10B981',
                weaponKind: 'satellite',
              });
            }
          }
        }

        // Autonomous Drones
        const totalDroneDps = d.droneDps;
        if (drones.length > 0 && totalDroneDps > 0) {
          const perDroneTickDps = totalDroneDps / drones.length;
          for (const dr of drones) {
            dr.timer -= dt;
            let gx = ship.x;
            let gy = ship.y;

            if (dr.phase === 'mine') {
              const outAng = Math.atan2(dr.y - cy, dr.x - cx) + dr.orbitBias * 0.25;
              gx = cx + Math.cos(outAng) * (baseRadius * getAvgRimNorm() + 34);
              gy = cy + Math.sin(outAng) * (baseRadius * getAvgRimNorm() + 34);

              dr.cooldown -= dt;
              if (dr.cooldown <= 0 && Math.hypot(dr.x - cx, dr.y - cy) < baseRadius + 100) {
                dr.cooldown = 0.52 + Math.random() * 0.25;
                const hit = surfaceImpactPoint(dr.x, dr.y, cx, cy, baseRadius, 0.25);
                const outNorm = Math.atan2(hit.y - cy, hit.x - cx);
                beams.push({
                  x1: dr.x,
                  y1: dr.y,
                  x2: hit.x,
                  y2: hit.y,
                  color: dr.color,
                  coreColor: '#FFFFFF',
                  width: 2.0,
                  life: 0.18,
                  maxLife: 0.18,
                  style: 'beam',
                  phase: Math.random() * Math.PI * 2,
                  sourceKind: 'drone',
                  droneId: dr.id,
                  hitLocalAngle: hit.angle,
                });
                spawnSparks(hit.x, hit.y, dr.color, 2, 115, outNorm, 0.9);
                orbitalAudio.playDroneLaser();
                applyDamageToMeteorite(perDroneTickDps * 0.68, hit.x, hit.y, hit.angle, {
                  isDrone: true,
                  droneId: dr.id,
                  color: dr.color,
                });
              }
              if (dr.timer <= 0) {
                dr.phase = 'return';
                dr.timer = 0.9 + Math.random() * 0.4;
                orbitalAudio.playDroneReturn();
              }
            } else {
              gx = ship.x + Math.sin(t * 3 + dr.orbitBias) * 16;
              gy = ship.y + Math.cos(t * 3 + dr.orbitBias) * 16;
              if (dr.timer <= 0 || Math.hypot(dr.x - ship.x, dr.y - ship.y) < 26) {
                dr.phase = 'mine';
                dr.timer = 2.6 + Math.random() * 1.6;
              }
            }

            const dx = gx - dr.x;
            const dy = gy - dr.y;
            const dist = Math.hypot(dx, dy);
            const spdMax = dr.phase === 'return' ? 185 : 140;
            const dvx = dist > 2 ? (dx / dist) * spdMax : 0;
            const dvy = dist > 2 ? (dy / dist) * spdMax : 0;
            dr.vx += (dvx - dr.vx) * 3.4 * dt;
            dr.vy += (dvy - dr.vy) * 3.4 * dt;
            dr.x += dr.vx * dt;
            dr.y += dr.vy * dt;
            dr.heading = Math.atan2(dr.vy || 0.01, dr.vx || 0.01);

            dr.trail.push({ x: dr.x, y: dr.y, life: 0.24 });
            if (dr.trail.length > 10) dr.trail.shift();
            for (let i = dr.trail.length - 1; i >= 0; i--) {
              dr.trail[i].life -= dt;
              if (dr.trail[i].life <= 0) dr.trail.splice(i, 1);
            }
          }
        }
      }

      // Advance ambient dust
      for (const ad of ambientDust) {
        ad.x += ad.vx * dt;
        ad.y += ad.vy * dt;
        if (ad.x > 1.05) ad.x = -0.05;
        if (ad.y > 1.05) ad.y = -0.05;
      }

      // Advance FX + live-anchor beams to moving muzzles & rotating rock surface!
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= dt;
        if (b.life <= 0) {
          beams.splice(i, 1);
          continue;
        }
        if (b.sourceKind === 'ship') {
          const m = shipMuzzlePos(b.sideOffset ?? 0, b.forwardOffset ?? 22);
          b.x1 = m.x;
          b.y1 = m.y;
        } else if (b.sourceKind === 'sat' && b.satIndex !== undefined && b.satCount) {
          const sa = satAngle + (b.satIndex * Math.PI * 2) / b.satCount;
          b.x1 = cx + Math.cos(sa) * (shipStandOff + 26);
          b.y1 = cy + Math.sin(sa) * (shipStandOff + 26);
        } else if (b.sourceKind === 'drone' && b.droneId) {
          const dr = drones.find((dItem) => dItem.id === b.droneId);
          if (dr) {
            b.x1 = dr.x;
            b.y1 = dr.y;
          }
        }
        if (b.hitLocalAngle !== undefined && met && met.hp > 0) {
          const rNorm = Math.max(0.06, getRimAtLocalAngle(b.hitLocalAngle));
          const lx = Math.cos(b.hitLocalAngle) * rNorm * baseRadius * met.aspectX;
          const ly = Math.sin(b.hitLocalAngle) * rNorm * baseRadius * met.aspectY;
          const cosM = Math.cos(metAngle);
          const sinM = Math.sin(metAngle);
          b.x2 = cx + metRecoilX + (lx * cosM - ly * sinM);
          b.y2 = cy + metRecoilY + (lx * sinM + ly * cosM);
        }
      }
      for (let i = impactFlares.length - 1; i >= 0; i--) {
        impactFlares[i].life -= dt;
        if (impactFlares[i].life <= 0) impactFlares.splice(i, 1);
      }
      for (let i = chains.length - 1; i >= 0; i--) {
        const ch = chains[i];
        ch.life -= dt;
        if (ch.life <= 0) {
          chains.splice(i, 1);
          continue;
        }
        if (ch.anchorShip && ch.points.length > 0) {
          ch.points[0].x = ship.x;
          ch.points[0].y = ship.y;
        }
      }
      for (let i = mortars.length - 1; i >= 0; i--) {
        const m = mortars[i];
        m.progress += dt * 1.9;
        // Track rotating meteorite target point so plasma shells never land in empty space
        if (met && met.hp > 0) {
          const rNorm = Math.max(0.08, getRimAtLocalAngle(m.targetLocalAngle));
          const lx = Math.cos(m.targetLocalAngle) * rNorm * baseRadius * met.aspectX;
          const ly = Math.sin(m.targetLocalAngle) * rNorm * baseRadius * met.aspectY;
          const cosM = Math.cos(metAngle);
          const sinM = Math.sin(metAngle);
          m.tx = cx + metRecoilX + (lx * cosM - ly * sinM);
          m.ty = cy + metRecoilY + (lx * sinM + ly * cosM);
        }
        const mx = m.sx + (m.tx - m.sx) * m.progress;
        const arc = Math.sin(m.progress * Math.PI) * -52;
        const my = m.sy + (m.ty - m.sy) * m.progress + arc;
        m.trail.push({ x: mx, y: my });
        if (m.trail.length > 14) m.trail.shift();

        m.smokeTimer -= dt;
        if (m.smokeTimer <= 0) {
          m.smokeTimer = 0.045;
          sparks.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24, r: 2.6, life: 0.3, maxLife: 0.3, color: 'rgba(251, 146, 60, 0.7)' });
        }
        if (m.progress >= 1) {
          const outNorm = Math.atan2(m.ty - cy, m.tx - cx);
          shockwaves.push({ x: m.tx, y: m.ty, maxRadius: 76, color: m.color, life: 0.42, maxLife: 0.42, lineWidth: 4.2 });
          shockwaves.push({ x: m.tx, y: m.ty, maxRadius: 46, color: '#FEF08A', life: 0.28, maxLife: 0.28, lineWidth: 2.4 });
          spawnShards(m.tx, m.ty, met?.shardColor ?? '#451A03', m.color, 12, 155);
          spawnSparks(m.tx, m.ty, '#FEF08A', 18, 220, outNorm, Math.PI * 1.1);
          spawnDust(m.tx, m.ty, '#FB923C', 4);
          shakePower = Math.max(shakePower, 6.2);
          orbitalAudio.playExplosion();
          const ang = Math.atan2(m.ty - cy, m.tx - cx) - metAngle;
          applyDamageToMeteorite(m.damage, m.tx, m.ty, ang, {
            color: m.color,
            weaponKind: 'mortar',
          });
          mortars.splice(i, 1);
        }
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        shockwaves[i].life -= dt;
        if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = tapRipples.length - 1; i >= 0; i--) {
        tapRipples[i].life -= dt;
        if (tapRipples[i].life <= 0) tapRipples.splice(i, 1);
      }
      // ALL mined rock shards are pulled into the ship's (or drone's) collector and vanish on impact!
      for (let i = shards.length - 1; i >= 0; i--) {
        const p = shards[i];
        p.age += dt;
        p.rot += p.vrot * dt;

        if (p.age > p.delay) {
          let tx = ship.x;
          let ty = ship.y;
          if (p.targetDroneId) {
            const targetDr = drones.find((dr) => dr.id === p.targetDroneId);
            if (targetDr) {
              tx = targetDr.x;
              ty = targetDr.y;
            }
          }
          const dx = tx - p.x;
          const dy = ty - p.y;
          const dist = Math.hypot(dx, dy);

          // Collected cleanly by ship/drone — vanishes with a tiny intake spark!
          if (dist < 20 || p.age > p.maxAge) {
            if (!p.targetDroneId) {
              collectorFlash = Math.min(1, collectorFlash + 0.22);
            }
            if (dist < 20) {
              orbitalAudio.playOreCollect(Boolean(p.targetDroneId));
            }
            spawnSparks(tx, ty, p.edgeColor, 2, 62);
            shards.splice(i, 1);
            continue;
          }

          const pull = Math.min(1350, 560 + (p.age - p.delay) * 950);
          p.vx += (dx / dist) * pull * dt;
          p.vy += (dy / dist) * pull * dt;
          p.vx *= 0.91;
          p.vy *= 0.91;

          // Shrink visibly as the chunk gets sucked into the collector bay
          p.size = p.initialSize * Math.max(0.28, Math.min(1, dist / 68));
        } else {
          p.vx *= 0.93;
          p.vy *= 0.93;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const dp = dustPuffs[i];
        dp.x += dp.vx * dt;
        dp.y += dp.vy * dt;
        dp.vx *= 0.95;
        dp.vy *= 0.95;
        dp.life -= dt;
        if (dp.life <= 0) dustPuffs.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.93;
        sp.vy *= 0.93;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }
      // Magnetic ore crystals curve gracefully into the player's ship!
      for (let i = oreOrbs.length - 1; i >= 0; i--) {
        const orb = oreOrbs[i];
        orb.age += dt;
        if (orb.age > 0.22) {
          const dx = ship.x - orb.x;
          const dy = ship.y - orb.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 22 || orb.age > orb.maxAge) {
            spawnSparks(ship.x, ship.y, orb.color, 2, 55);
            oreOrbs.splice(i, 1);
            continue;
          }
          const pull = Math.min(980, 420 + orb.age * 520);
          orb.vx += (dx / dist) * pull * dt;
          orb.vy += (dy / dist) * pull * dt;
          orb.vx *= 0.94;
          orb.vy *= 0.94;
        } else {
          orb.vx *= 0.95;
          orb.vy *= 0.95;
        }
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i];
        f.y += f.vy * dt;
        f.life -= dt;
        if (f.life <= 0) floats.splice(i, 1);
      }
      if (shakePower > 0) shakePower = Math.max(0, shakePower - dt * 26);

      flushTimer += dt;
      if (flushTimer >= 0.16) {
        flushTimer = 0;
        flushPending();
      }

      hudTimer += dt;
      if (met && hudTimer >= 0.08) {
        hudTimer = 0;
        const hpRatio = Math.max(0, Math.min(1, met.hp / Math.max(1, met.maxHp)));
        onLiveHUDRef.current({
          materialName: met.materialName,
          hp: met.hp,
          maxHp: met.maxHp,
          minedPct: Math.round((1 - hpRatio) * 100),
          glowColor: met.glowColor,
          isWarping: warpTimer > 0,
        });
      }

      // === RENDER LIVING SPACE DIORAMA ===
      ctx.save();
      if (shakePower > 0.2) {
        ctx.translate((Math.random() - 0.5) * shakePower, (Math.random() - 0.5) * shakePower);
      }

      const dio = met?.diorama;
      ctx.fillStyle = dio?.bgTint ?? '#090C10';
      ctx.fillRect(-14, -14, width + 28, height + 28);

      // Subtle deep space photo base
      if (bgReady) {
        const imgRatio = bgImg.width / Math.max(1, bgImg.height);
        const viewRatio = width / Math.max(1, height);
        let dw = width;
        let dh = height;
        let dx = 0;
        let dy = 0;
        if (viewRatio > imgRatio) {
          dh = width / imgRatio;
          dy = (height - dh) / 2;
        } else {
          dw = height * imgRatio;
          dx = (width - dw) / 2;
        }
        ctx.globalAlpha = 0.34;
        ctx.drawImage(bgImg, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }

      // Loving per-galaxy nebula wash & warm top-left sun glow
      if (dio) {
        const n1 = ctx.createRadialGradient(width * 0.22, height * 0.2, 20, width * 0.22, height * 0.2, Math.max(width, height) * 0.72);
        n1.addColorStop(0, dio.sunGlowColor);
        n1.addColorStop(0.5, dio.nebulaA);
        n1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = n1;
        ctx.fillRect(0, 0, width, height);

        const n2 = ctx.createRadialGradient(width * 0.85, height * 0.78, 10, width * 0.85, height * 0.78, Math.max(width, height) * 0.65);
        n2.addColorStop(0, dio.nebulaB);
        n2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = n2;
        ctx.fillRect(0, 0, width, height);
      }

      // Twinkling multi-depth stars
      for (const st of stars) {
        const alpha = (0.2 + 0.45 * Math.abs(Math.sin(t * (0.6 + st.depth * 0.5) + st.twinkle))) * (0.6 + st.depth * 0.4);
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
        ctx.beginPath();
        ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant crescent ringed planet in parallax (gives real depth & handcrafted level design!)
      if (dio) {
        const px = dio.planetX * width + Math.sin(t * 0.08) * 6;
        const py = dio.planetY * height + Math.cos(t * 0.06) * 4;
        const pr = Math.max(38, minDim * dio.planetRadiusNorm);
        ctx.save();
        ctx.translate(px, py);

        // Back ring half
        if (dio.planetRingColor) {
          ctx.strokeStyle = dio.planetRingColor;
          ctx.lineWidth = Math.max(5, pr * 0.14);
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * 1.72, pr * 0.38, -0.22, Math.PI, Math.PI * 2);
          ctx.stroke();
        }

        // Planet sphere with crisp terminator crescent lighting
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, Math.PI * 2);
        ctx.save();
        ctx.clip();
        const pg = ctx.createRadialGradient(-pr * 0.42, -pr * 0.42, pr * 0.08, pr * 0.25, pr * 0.25, pr * 1.28);
        pg.addColorStop(0, dio.planetColor);
        pg.addColorStop(0.55, dio.planetShadow);
        pg.addColorStop(1, 'rgba(5, 8, 14, 0.96)');
        ctx.fillStyle = pg;
        ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
        // Subtle atmospheric band
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-pr, -pr * 0.25, pr * 2, pr * 0.16);
        ctx.fillRect(-pr, pr * 0.22, pr * 2, pr * 0.08);
        ctx.restore();

        // Atmospheric rim glow
        const ag = ctx.createRadialGradient(0, 0, pr * 0.88, 0, 0, pr * 1.18);
        ag.addColorStop(0, `${dio.planetColor}55`);
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Front ring half
        if (dio.planetRingColor) {
          ctx.strokeStyle = dio.planetRingColor;
          ctx.lineWidth = Math.max(5, pr * 0.14);
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * 1.72, pr * 0.38, -0.22, 0, Math.PI);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Soft drifting cosmic dust motes
      if (dio) {
        for (const ad of ambientDust) {
          ctx.fillStyle = dio.dustColor;
          ctx.globalAlpha = ad.alpha;
          ctx.beginPath();
          ctx.arc(ad.x * width, ad.y * height, ad.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // === CONTIGUOUS SHRINKING METEORITE (zero detached rubble!) ===
      if (met && met.hp > 0 && warpTimer <= 0.08 && metBufRef.current) {
        const hpRatio = Math.max(0, met.hp / Math.max(1, met.maxHp));
        const minedRatio = 1 - hpRatio;
        const avgNorm = getAvgRimNorm();
        // Smooth elastic warp-in scale entrance
        const entryEased = spawnAnimRef.current > 0 ? 1 - Math.pow(spawnAnimRef.current, 3) : 1;
        const entryScale = 0.25 + 0.75 * entryEased;

        const tremor = hpRatio < 0.28 ? (0.28 - hpRatio) * 7 : 0;
        const axPos = cx + metRecoilX + (tremor > 0 ? (Math.random() - 0.5) * tremor : 0);
        const ayPos = cy + metRecoilY + (tremor > 0 ? (Math.random() - 0.5) * tremor : 0);
        const drawSpan = (baseRadius / BUF_ROCK_RADIUS) * BUF_SIZE * entryScale;

        // Back orbital debris ring (fades cleanly as the rock is mined away)
        if (met.hasRing && hpRatio > 0.08) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, hpRatio * 2.2);
          drawOrbitalRing(axPos, ayPos, baseRadius * 1.44 * entryScale, baseRadius * 0.38 * entryScale, met.ringTilt, met.ringColor, 'back');
          ctx.restore();
        }

        // Boss aura containment halo
        if (met.isBoss) {
          const bossPulse = 0.22 + Math.sin(t * 3.5) * 0.08;
          ctx.save();
          ctx.strokeStyle = met.coreOuterColor;
          ctx.globalAlpha = bossPulse * Math.min(1, hpRatio * 2);
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(axPos, ayPos, baseRadius * (0.4 + 0.78 * avgNorm) * entryScale, t * 0.25, t * 0.25 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Soft glowing planetary back-halo (shrinks proportionally with the rock!)
        const haloOuter = Math.max(18, baseRadius * (0.25 + avgNorm * 1.18) * entryScale);
        const halo = ctx.createRadialGradient(axPos, ayPos, haloOuter * 0.24, axPos, ayPos, haloOuter);
        halo.addColorStop(0, `${met.coreOuterColor}${hpRatio < 0.35 ? '64' : '30'}`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(axPos, ayPos, haloOuter, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(axPos, ayPos);
        ctx.rotate(metAngle);

        // Hard clip strictly to the live contiguous carved rim -> ZERO floating chunks can ever remain!
        const liveR = baseRadius * entryScale;
        ctx.save();
        traceLiveRimPath(ctx, rimRadiiRef.current, liveR, met.aspectX, met.aspectY);
        ctx.clip();

        // 1. Intact photorealistic NASA meteorite surface with 3D directional lighting
        ctx.drawImage(metBufRef.current, -drawSpan / 2, -drawSpan / 2, drawSpan, drawSpan);

        // 2. Pulsing inner core glow visible as crust thins away toward center
        if (minedRatio > 0.12) {
          const coreGlowR = Math.max(10, liveR * avgNorm * (0.45 + minedRatio * 0.7));
          const corePulse = 0.86 + Math.sin(t * (5 + minedRatio * 7)) * 0.14;
          const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, coreGlowR * corePulse);
          cg.addColorStop(0, met.coreHotColor);
          cg.addColorStop(0.42, met.coreOuterColor);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.68, minedRatio * 0.72);
          ctx.fillStyle = cg;
          ctx.fillRect(-liveR * 1.3, -liveR * 1.3, liveR * 2.6, liveR * 2.6);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }

        // 3. Dark sculpted scorched depth bevel right along the freshly mined perimeter
        ctx.strokeStyle = 'rgba(8, 6, 6, 0.78)';
        ctx.lineWidth = Math.max(4, liveR * 0.08);
        traceLiveRimPath(ctx, rimRadiiRef.current, liveR, met.aspectX, met.aspectY);
        ctx.stroke();

        // 4. Brief crisp hit flash on tap/crit
        if (hitFlash > 0.04) {
          ctx.fillStyle = met.coreHotColor;
          ctx.globalAlpha = hitFlash * 0.18;
          ctx.fillRect(-liveR * 1.3, -liveR * 1.3, liveR * 2.6, liveR * 2.6);
          ctx.globalAlpha = 1;
        }

        ctx.restore(); // end rim clip

        // 5. Incandescent molten/crystalline rim glow ONLY along freshly carved hot sectors!
        const rim = rimRadiiRef.current;
        const heat = sectorHeatRef.current;
        if (rim.length === SECTORS && heat.length === SECTORS) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let i = 0; i < SECTORS; i++) {
            const hVal = heat[i];
            if (hVal < 0.06) continue;
            const nextI = (i + 1) % SECTORS;
            const a0 = (i / SECTORS) * Math.PI * 2;
            const a1 = (nextI / SECTORS) * Math.PI * 2;
            const r0 = Math.max(0.01, rim[i]) * liveR;
            const r1 = Math.max(0.01, rim[nextI]) * liveR;
            const x0 = Math.cos(a0) * r0 * met.aspectX;
            const y0 = Math.sin(a0) * r0 * met.aspectY;
            const x1 = Math.cos(a1) * r1 * met.aspectX;
            const y1 = Math.sin(a1) * r1 * met.aspectY;

            ctx.globalAlpha = hVal * 0.65;
            ctx.strokeStyle = met.coreOuterColor;
            ctx.lineWidth = 5 + hVal * 7;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();

            ctx.globalAlpha = hVal * 0.9;
            ctx.strokeStyle = met.coreHotColor;
            ctx.lineWidth = 1.8 + hVal * 2.4;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Subtle sunlit rim edge so the silhouette reads cleanly against deep space
        ctx.strokeStyle = 'rgba(255, 244, 214, 0.24)';
        ctx.lineWidth = 1.5;
        traceLiveRimPath(ctx, rimRadiiRef.current, liveR, met.aspectX, met.aspectY);
        ctx.stroke();

        ctx.restore();

        // Front orbital debris ring (fades cleanly in sync with back ring)
        if (met.hasRing && hpRatio > 0.08) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, hpRatio * 2.2);
          drawOrbitalRing(axPos, ayPos, baseRadius * 1.44 * entryScale, baseRadius * 0.38 * entryScale, met.ringTilt, met.ringColor, 'front');
          ctx.restore();
        }

        // Orbiting moonlets (shrink & fade smoothly as the asteroid mass disappears)
        if (hpRatio > 0.06) {
          const moonAlpha = Math.min(1, hpRatio * 2.4);
          const moonScale = 0.5 + 0.5 * Math.min(1, hpRatio * 1.6);
          ctx.save();
          ctx.globalAlpha = moonAlpha;
          for (const m of met.moonlets) {
            const ma = m.angle + t * m.speed;
            const mx = axPos + Math.cos(ma) * baseRadius * m.orbitMult * entryScale * (0.45 + 0.55 * avgNorm);
            const my = ayPos + Math.sin(ma) * baseRadius * m.orbitMult * 0.8 * entryScale * (0.45 + 0.55 * avgNorm);
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ma * 1.4);
            ctx.fillStyle = met.shardColor;
            ctx.strokeStyle = m.color;
            ctx.lineWidth = 1;
            const verts = makeRockVertices(m.angle * 30, 6);
            ctx.beginPath();
            verts.forEach((v, idx) => {
              const px = v.x * m.size * moonScale;
              const py = v.y * m.size * moonScale;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
      }

      // Dust puffs drifting off carved craters
      for (const dp of dustPuffs) {
        const p = 1 - dp.life / dp.maxLife;
        ctx.globalAlpha = (1 - p) * 0.28;
        ctx.fillStyle = dp.color;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, dp.r + (dp.maxR - dp.r) * p, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Orbit-Sägen hugging & carving the live shrinking rock rim with glowing friction trails!
      if (s.weapons.saws > 0 && met && met.hp > 0) {
        const sawCount = Math.min(5, 1 + Math.floor(s.weapons.saws / 5));
        const redHot = s.weapons.saws >= 15;
        for (let i = 0; i < sawCount; i++) {
          const worldA = sawAngle + (i * Math.PI * 2) / sawCount;
          const rNorm = Math.max(0.1, getRimAtLocalAngle(worldA - metAngle));
          const sawR = baseRadius * rNorm;
          const sx = cx + metRecoilX + Math.cos(worldA) * sawR;
          const sy = cy + metRecoilY + Math.sin(worldA) * sawR;

          // Molten friction streak trailing along the cut rim
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = redHot ? 'rgba(249,115,22,0.75)' : 'rgba(251,191,36,0.5)';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx + metRecoilX, cy + metRecoilY, sawR, worldA - 0.34, worldA);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(t * 17);
          const sawSize = 9.5 + Math.min(5, s.weapons.saws * 0.14);
          // Subtle blade spin halo
          const sg = ctx.createRadialGradient(0, 0, sawSize * 0.3, 0, 0, sawSize * 1.4);
          sg.addColorStop(0, redHot ? 'rgba(251,146,60,0.45)' : 'rgba(253,224,71,0.28)');
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, sawSize * 1.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = redHot ? '#F97316' : '#CBD5E1';
          ctx.strokeStyle = redHot ? '#FEF08A' : '#F59E0B';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let tooth = 0; tooth < 10; tooth++) {
            const ta = (tooth * Math.PI) / 5;
            ctx.lineTo(Math.cos(ta) * sawSize, Math.sin(ta) * sawSize);
            ctx.lineTo(Math.cos(ta + 0.22) * (sawSize * 0.62), Math.sin(ta + 0.22) * (sawSize * 0.62));
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Bright metallic center axle
          ctx.fillStyle = redHot ? '#FEF08A' : '#F8FAFC';
          ctx.beginPath();
          ctx.arc(0, 0, sawSize * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Cooling molten/crystalline impact hotspots anchored right on the rotating asteroid surface!
      if (impactFlares.length > 0 && met && met.hp > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cosM = Math.cos(metAngle);
        const sinM = Math.sin(metAngle);
        for (const fl of impactFlares) {
          const p = Math.max(0, fl.life / fl.maxLife);
          const eased = p * p;
          const rNorm = Math.max(0.05, getRimAtLocalAngle(fl.localAngle));
          const lx = Math.cos(fl.localAngle) * rNorm * baseRadius * met.aspectX;
          const ly = Math.sin(fl.localAngle) * rNorm * baseRadius * met.aspectY;
          const fx = cx + metRecoilX + (lx * cosM - ly * sinM);
          const fy = cy + metRecoilY + (lx * sinM + ly * cosM);
          const rad = fl.size * (0.7 + (1 - p) * 0.55);

          const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, rad);
          fg.addColorStop(0, fl.hotColor);
          fg.addColorStop(0.32, fl.color);
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = eased * 0.85;
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, fy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Ship fading ion ribbon trail
      if (ship.trail.length > 1) {
        const trailColor =
          (s.shipModules.thrusters ?? 0) >= 20
            ? 'rgba(167, 139, 250,'
            : (s.shipModules.thrusters ?? 0) >= 10
            ? 'rgba(34, 211, 238,'
            : 'rgba(56, 189, 248,';
        for (let i = 1; i < ship.trail.length; i++) {
          const p0 = ship.trail[i - 1];
          const p1 = ship.trail[i];
          const norm = Math.max(0, Math.min(1, p1.life / 0.45));
          ctx.strokeStyle = `${trailColor} ${norm * 0.46})`;
          ctx.lineWidth = 1 + norm * (3.2 + Math.min(2.5, (s.shipModules.thrusters ?? 0) * 0.1));
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      // === ADDITIVE LAYERED ENERGY BEAMS, HELIX DRILLS & ORBITAL LANCES ===
      if (beams.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const b of beams) {
          const rawAlpha = Math.max(0, b.life / b.maxLife);
          const alpha = Math.pow(rawAlpha, 0.72);
          const dx = b.x2 - b.x1;
          const dy = b.y2 - b.y1;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / len;
          const ny = dx / len;
          const pulse = 0.88 + Math.sin(t * 42 + b.phase) * 0.14;

          // 1. Wide soft outer plasma sheath
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 4.4 * pulse;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          // 2. Medium glowing beam body
          ctx.globalAlpha = alpha * 0.62;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.0 * pulse;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          // 3. Swirling helix coil for drill & orbital lance beams!
          if (b.style === 'drill' || b.style === 'lance') {
            const steps = Math.min(20, Math.max(8, Math.floor(len / 10)));
            const amp = b.width * (b.style === 'lance' ? 1.5 : 1.05) * (0.45 + rawAlpha * 0.55);
            ctx.globalAlpha = alpha * 0.72;
            ctx.strokeStyle = b.coreColor ?? '#FFFFFF';
            ctx.lineWidth = Math.max(1.1, b.width * 0.34);
            ctx.beginPath();
            for (let sIdx = 0; sIdx <= steps; sIdx++) {
              const frac = sIdx / steps;
              const wave = Math.sin(frac * 14 - t * 28 + b.phase) * amp * Math.sin(frac * Math.PI);
              const px = b.x1 + dx * frac + nx * wave;
              const py = b.y1 + dy * frac + ny * wave;
              if (sIdx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Traveling energy pulse knot along the beam toward impact!
            const travel = (1 - rawAlpha) * 0.92;
            const px = b.x1 + dx * travel;
            const py = b.y1 + dy * travel;
            ctx.globalAlpha = alpha * 0.9;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(px, py, b.width * (b.style === 'lance' ? 1.15 : 0.75), 0, Math.PI * 2);
            ctx.fill();
          }

          // 4. White-hot laser filament core
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.2, b.width * 0.54);
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          // 5. Muzzle bloom flash at firing barrel
          const mRad = b.width * 2.1;
          const mg = ctx.createRadialGradient(b.x1, b.y1, 1, b.x1, b.y1, mRad);
          mg.addColorStop(0, '#FFFFFF');
          mg.addColorStop(0.45, b.color);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = alpha * 0.85;
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(b.x1, b.y1, mRad, 0, Math.PI * 2);
          ctx.fill();

          // 6. Layered impact bloom + crisp star flare cross-glint right on the asteroid crust!
          const flareR = (b.style === 'lance' ? b.width * 4.4 : b.width * 3.1) * pulse;
          const ig = ctx.createRadialGradient(b.x2, b.y2, 1, b.x2, b.y2, flareR);
          ig.addColorStop(0, '#FFFFFF');
          ig.addColorStop(0.32, b.color);
          ig.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = alpha;
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, flareR, 0, Math.PI * 2);
          ctx.fill();

          // Crisp cross-star glint for high-impact drill / lance / laser hits
          const glLen = flareR * (b.style === 'lance' ? 1.15 : 0.85);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1, b.width * 0.28);
          ctx.globalAlpha = alpha * 0.88;
          ctx.beginPath();
          ctx.moveTo(b.x2 - glLen, b.y2);
          ctx.lineTo(b.x2 + glLen, b.y2);
          ctx.moveTo(b.x2, b.y2 - glLen);
          ctx.lineTo(b.x2, b.y2 + glLen);
          ctx.stroke();
        }
        ctx.restore();
      }

      // === SUBDIVIDED ADDITIVE CHAIN LIGHTNING ARCS ===
      if (chains.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const ch of chains) {
          const alpha = Math.max(0, ch.life / ch.maxLife);
          const buildPath = (jitterScale: number, seedOffset: number) => {
            ctx.beginPath();
            for (let i = 0; i < ch.points.length - 1; i++) {
              const p1 = ch.points[i];
              const p2 = ch.points[i + 1];
              const segs = 4;
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dLen = Math.max(1, Math.hypot(dx, dy));
              const nx = -dy / dLen;
              const ny = dx / dLen;
              if (i === 0) ctx.moveTo(p1.x, p1.y);
              for (let sIdx = 1; sIdx <= segs; sIdx++) {
                const frac = sIdx / segs;
                const env = sIdx < segs ? Math.sin(frac * Math.PI) : 0;
                const wave =
                  Math.sin(t * 48 + ch.seed + i * 7.3 + sIdx * 11.7 + seedOffset) *
                  14 *
                  jitterScale *
                  env;
                ctx.lineTo(p1.x + dx * frac + nx * wave, p1.y + dy * frac + ny * wave);
              }
            }
          };

          // Wide cyan glow sheath
          ctx.globalAlpha = alpha * 0.42;
          ctx.strokeStyle = ch.color;
          ctx.lineWidth = 7.5;
          buildPath(1.1, 0);
          ctx.stroke();

          // Sharp electric bolt
          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 2.6;
          buildPath(1.0, 0);
          ctx.stroke();

          // Hot white filament
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.25;
          buildPath(0.65, 1.8);
          ctx.stroke();

          // Contact flash nodes on rock bounce points
          for (let i = 1; i < ch.points.length; i++) {
            const pt = ch.points[i];
            const nr = 10 + (1 - alpha) * 8;
            const ng = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, nr);
            ng.addColorStop(0, '#FFFFFF');
            ng.addColorStop(0.4, ch.color);
            ng.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = alpha * 0.9;
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, nr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // === PLASMA MORTARS WITH RIBBON TRAILS & TARGET RETICLE ===
      if (mortars.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const m of mortars) {
          // Glowing curved flight ribbon
          if (m.trail.length > 1) {
            for (let i = 1; i < m.trail.length; i++) {
              const frac = i / m.trail.length;
              ctx.globalAlpha = frac * 0.65;
              ctx.strokeStyle = m.color;
              ctx.lineWidth = 1.5 + frac * 5.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(m.trail[i - 1].x, m.trail[i - 1].y);
              ctx.lineTo(m.trail[i].x, m.trail[i].y);
              ctx.stroke();
            }
          }

          // Shrinking impact reticle right on the rotating asteroid rim
          const rem = Math.max(0, 1 - m.progress);
          ctx.globalAlpha = 0.25 + m.progress * 0.5;
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(m.tx, m.ty, 6 + rem * 22, 0, Math.PI * 2);
          ctx.stroke();

          // Glowing shell head
          const mx = m.sx + (m.tx - m.sx) * m.progress;
          const arc = Math.sin(m.progress * Math.PI) * -52;
          const my = m.sy + (m.ty - m.sy) * m.progress + arc;
          const sg = ctx.createRadialGradient(mx, my, 1, mx, my, 14);
          sg.addColorStop(0, '#FFFFFF');
          sg.addColorStop(0.35, '#FEF08A');
          sg.addColorStop(0.7, m.color);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(mx, my, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Magnetic ore crystals swooping into ship
      for (const orb of oreOrbs) {
        ctx.save();
        ctx.translate(orb.x, orb.y);
        ctx.rotate(t * 5 + orb.age * 4);
        ctx.fillStyle = orb.color;
        ctx.shadowColor = orb.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -orb.size * 1.25);
        ctx.lineTo(orb.size * 0.85, 0);
        ctx.lineTo(0, orb.size * 1.25);
        ctx.lineTo(-orb.size * 0.85, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Smooth cubic ease-out additive shockwaves
      if (shockwaves.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sw of shockwaves) {
          const p = 1 - sw.life / sw.maxLife;
          const eased = 1 - Math.pow(1 - p, 3);
          ctx.globalAlpha = Math.pow(1 - p, 1.3) * 0.82;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = (sw.lineWidth ?? 3) * (1 - p * 0.72);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.maxRadius * eased, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tap ripples directly under player thumb
      for (const rp of tapRipples) {
        const p = 1 - rp.life / rp.maxLife;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.65;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.2 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 10 + p * 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // High-craft Drones
      for (const dr of drones) {
        if (dr.trail.length > 1) {
          for (let i = 1; i < dr.trail.length; i++) {
            const p0 = dr.trail[i - 1];
            const p1 = dr.trail[i];
            ctx.strokeStyle = dr.color;
            ctx.globalAlpha = (p1.life / 0.24) * 0.38;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        drawHighCraftDrone(ctx, dr.x, dr.y, dr.heading, dr.color, dr.phase === 'return', dr.type);
      }

      // Relay Satellites
      if (s.weapons.satellite > 0) {
        const satCount = Math.min(3, 1 + Math.floor(s.weapons.satellite / 15));
        for (let i = 0; i < satCount; i++) {
          const sa = satAngle + (i * Math.PI * 2) / satCount;
          const satX = cx + Math.cos(sa) * (shipStandOff + 26);
          const satY = cy + Math.sin(sa) * (shipStandOff + 26);
          drawRelaySatellite(ctx, satX, satY, sa + Math.PI, t);
        }
      }

      // Evolving high-craft main spacecraft
      drawEvolvingSpacecraft({
        ctx,
        x: ship.x,
        y: ship.y,
        heading: ship.heading,
        state: s,
        trimColor: cosmetic.shipTrim,
        thrust: ship.thrust,
        time: t,
        drillSpin: ship.drillSpin,
        scannerAngle: ship.scannerAngle,
        upgradeGlow: shipUpgradeGlow,
      });

      // Warp streaks during sector jump
      if (warpTimer > 0) {
        const intensity = Math.sin((warpTimer / 1.08) * Math.PI);
        ctx.save();
        ctx.globalAlpha = intensity * 0.8;
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.7;
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI * 2) / 32 + t * 0.4;
          const r1 = 20 + intensity * 30;
          const r2 = Math.max(width, height) * 0.72;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tractor-beam suction threads visibly pulling incoming asteroid chunks into the ship!
      ctx.save();
      ctx.lineCap = 'round';
      let drawnTethers = 0;
      for (const p of shards) {
        if (p.age <= p.delay || p.targetDroneId || drawnTethers >= 7) continue;
        const dist = Math.hypot(ship.x - p.x, ship.y - p.y);
        if (dist > 340) continue;
        drawnTethers += 1;
        ctx.globalAlpha = Math.max(0.08, Math.min(0.4, (1 - dist / 340) * 0.42));
        ctx.strokeStyle = cosmetic.beamColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.restore();

      // Collectible rock shards shrinking smoothly as they enter the ship's collector
      for (const p of shards) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.age > p.delay ? cosmetic.beamColor : p.edgeColor;
        ctx.lineWidth = p.age > p.delay ? 1.1 : 0.85;
        ctx.beginPath();
        p.verts.forEach((v, idx) => {
          const px = v.x * p.size;
          const py = v.y * p.size;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Subtle collector hull intake pulse when harvested asteroid chunks arrive
      if (collectorFlash > 0.04) {
        ctx.save();
        const cg = ctx.createRadialGradient(ship.x, ship.y, 4, ship.x, ship.y, 28 + collectorFlash * 10);
        cg.addColorStop(0, `${cosmetic.beamColor}88`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.globalAlpha = collectorFlash * 0.7;
        ctx.beginPath();
        ctx.arc(ship.x, ship.y, 28 + collectorFlash * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Directional velocity-stretched sparks & soft RCS puffs
      for (const sp of sparks) {
        const alpha = Math.max(0, sp.life / sp.maxLife);
        if (sp.streak) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha;
          ctx.lineCap = 'round';
          const tailX = sp.x - sp.vx * 0.038;
          const tailY = sp.y - sp.vy * 0.038;
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = sp.r * 1.35;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.8, sp.r * 0.52);
          ctx.beginPath();
          ctx.moveTo(sp.x - sp.vx * 0.016, sp.y - sp.vy * 0.016);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Crisp floating damage & reward numbers
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const f of floats) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.font = `700 ${Math.round(13.5 * f.scale)}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = 'rgba(9,12,16,0.9)';
        ctx.fillText(f.text, f.x + 1.2, f.y + 1.2);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      preloadTimers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(rafId);
      ro.disconnect();
      flushPending();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full h-full touch-none select-none cursor-pointer"
    />
  );
};
