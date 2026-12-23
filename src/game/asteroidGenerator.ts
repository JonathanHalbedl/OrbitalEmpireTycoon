import { BiomeDef, DailyEventDef, MeteoriteMaterial } from './types';
import { getBiomeForLevel } from './catalog';
import { getLevelInfo } from './format';

/** Fast deterministic PRNG (Mulberry32) */
function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CrackSegment {
  points: { x: number; y: number }[];
  threshold: number; // Reveals when hpRatio <= threshold (e.g. 0.85, 0.6, 0.35)
  width: number;
}

export interface MoonletDef {
  angle: number;
  orbitMult: number;
  size: number;
  speed: number;
  color: string;
}

export interface GalaxyDiorama {
  nebulaA: string;
  nebulaB: string;
  bgTint: string;
  planetColor: string;
  planetShadow: string;
  planetRingColor: string | null;
  planetX: number; // normalized 0..1
  planetY: number;
  planetRadiusNorm: number; // fraction of minDim
  dustColor: string;
  sunGlowColor: string;
}

export interface GeneratedMeteorite {
  totalLevel: number;
  galaxy: number;
  sector: number;
  isBoss: boolean;
  biome: BiomeDef;
  material: MeteoriteMaterial;
  materialName: string;
  rotationSeed: number;
  rotationSpeed: number;
  aspectX: number;
  aspectY: number;
  radiusScale: number;
  hasRing: boolean;
  ringTilt: number;
  ringColor: string;
  moonlets: MoonletDef[];
  filterHue: number;
  filterSat: number;
  filterBright: number;
  filterContrast: number;
  glowColor: string;
  crackColor: string;
  coreOuterColor: string;
  coreHotColor: string;
  shardColor: string;
  shardEdgeColor: string;
  hp: number;
  maxHp: number;
  totalCreditReward: number;
  clearBonusCredits: number;
  clearBonusCrystals: number;
  cracks: CrackSegment[];
  diorama: GalaxyDiorama;
}

interface MaterialTemplate {
  material: MeteoriteMaterial;
  names: string[];
  glowColor: string;
  crackColor: string;
  shardColor: string;
  shardEdgeColor: string;
  ringColor: string;
  hueRange: [number, number];
}

const MATERIAL_ORDER: MeteoriteMaterial[] = [
  'iron',
  'copper',
  'gold',
  'volcanic',
  'cryo',
  'emerald',
  'quantum',
];

const MATERIAL_TEMPLATES: Record<MeteoriteMaterial, MaterialTemplate> = {
  iron: {
    material: 'iron',
    names: ['Nickel-Eisen-Chondrit', 'Stahlerz-Monolith', 'Schlacke-Boulder', 'Gürtel-Regolith'],
    glowColor: '#94A3B8',
    crackColor: '#F97316',
    shardColor: '#475569',
    shardEdgeColor: '#CBD5E1',
    ringColor: 'rgba(148, 163, 184, 0.25)',
    hueRange: [-18, 18],
  },
  copper: {
    material: 'copper',
    names: ['Kupfer-Oxyd-Kern', 'Bronze-Basalt', 'Rost-Metalloid', 'Terrakotta-Meteor'],
    glowColor: '#EA580C',
    crackColor: '#FB923C',
    shardColor: '#7C2D12',
    shardEdgeColor: '#FDBA74',
    ringColor: 'rgba(234, 88, 12, 0.26)',
    hueRange: [-16, 16],
  },
  gold: {
    material: 'gold',
    names: ['Goldader-Monolith', 'Pyrit-Planetoid', 'Sonnenmetall-Brocken', 'Aurum-Kruste'],
    glowColor: '#F59E0B',
    crackColor: '#FEF08A',
    shardColor: '#92400E',
    shardEdgeColor: '#FDE047',
    ringColor: 'rgba(251, 191, 36, 0.3)',
    hueRange: [-12, 14],
  },
  volcanic: {
    material: 'volcanic',
    names: ['Vulkan-Obsidian', 'Magma-Kern', 'Schmelz-Basalt', 'Glut-Meteorit'],
    glowColor: '#F97316',
    crackColor: '#FFEDD5',
    shardColor: '#292524',
    shardEdgeColor: '#FB923C',
    ringColor: 'rgba(249, 115, 22, 0.32)',
    hueRange: [-22, 14],
  },
  cryo: {
    material: 'cryo',
    names: ['Kryo-Eiskomet', 'Frost-Kristall', 'Kobalt-Gletscher', 'Tiefkalt-Brocken'],
    glowColor: '#38BDF8',
    crackColor: '#BAE6FD',
    shardColor: '#1E3A5F',
    shardEdgeColor: '#7DD3FC',
    ringColor: 'rgba(56, 189, 248, 0.32)',
    hueRange: [-20, 22],
  },
  emerald: {
    material: 'emerald',
    names: ['Smaragd-Geode', 'Beryll-Schiefer', 'Viridian-Kern', 'Kristall-Brekzie'],
    glowColor: '#10B981',
    crackColor: '#6EE7B7',
    shardColor: '#064E3B',
    shardEdgeColor: '#34D399',
    ringColor: 'rgba(16, 185, 129, 0.3)',
    hueRange: [-22, 22],
  },
  quantum: {
    material: 'quantum',
    names: ['Quanten-Anomalie', 'Wolfram-Risskern', 'Plasma-Meteor', 'Void-Monolith'],
    glowColor: '#A78BFA',
    crackColor: '#22D3EE',
    shardColor: '#1E1B4B',
    shardEdgeColor: '#C4B5FD',
    ringColor: 'rgba(167, 139, 250, 0.35)',
    hueRange: [-35, 35],
  },
};

const GALAXY_DIORAMAS: Omit<GalaxyDiorama, 'planetX' | 'planetY' | 'planetRadiusNorm'>[] = [
  {
    nebulaA: 'rgba(245, 158, 11, 0.16)',
    nebulaB: 'rgba(56, 189, 248, 0.10)',
    bgTint: '#0B1018',
    planetColor: '#64748B',
    planetShadow: '#0F172A',
    planetRingColor: 'rgba(245, 158, 11, 0.25)',
    dustColor: 'rgba(253, 224, 71, 0.36)',
    sunGlowColor: 'rgba(251, 191, 36, 0.18)',
  },
  {
    nebulaA: 'rgba(56, 189, 248, 0.18)',
    nebulaB: 'rgba(99, 102, 241, 0.12)',
    bgTint: '#08111D',
    planetColor: '#0284C7',
    planetShadow: '#082F49',
    planetRingColor: 'rgba(125, 211, 252, 0.28)',
    dustColor: 'rgba(125, 211, 252, 0.4)',
    sunGlowColor: 'rgba(56, 189, 248, 0.2)',
  },
  {
    nebulaA: 'rgba(249, 115, 22, 0.18)',
    nebulaB: 'rgba(220, 38, 38, 0.11)',
    bgTint: '#140B09',
    planetColor: '#C2410C',
    planetShadow: '#2A0F0A',
    planetRingColor: 'rgba(251, 146, 60, 0.26)',
    dustColor: 'rgba(253, 186, 116, 0.4)',
    sunGlowColor: 'rgba(249, 115, 22, 0.22)',
  },
  {
    nebulaA: 'rgba(16, 185, 129, 0.16)',
    nebulaB: 'rgba(6, 182, 212, 0.13)',
    bgTint: '#071313',
    planetColor: '#059669',
    planetShadow: '#022C22',
    planetRingColor: 'rgba(110, 231, 183, 0.26)',
    dustColor: 'rgba(110, 231, 183, 0.38)',
    sunGlowColor: 'rgba(52, 211, 153, 0.2)',
  },
  {
    nebulaA: 'rgba(167, 139, 250, 0.19)',
    nebulaB: 'rgba(236, 72, 153, 0.10)',
    bgTint: '#0F0B1A',
    planetColor: '#6D28D9',
    planetShadow: '#1E1B4B',
    planetRingColor: 'rgba(196, 181, 253, 0.32)',
    dustColor: 'rgba(216, 180, 254, 0.42)',
    sunGlowColor: 'rgba(167, 139, 250, 0.2)',
  },
];

const LEVEL_ADJECTIVES = [
  'Uralter',
  'Massiver',
  'Schwerer',
  'Gepanzeter',
  'Glühender',
  'Zerklüfteter',
  'Verdichteter',
  'Exotischer',
  'Kosmischer',
  'Titanischer',
];

function pickMaterialForLevel(level: number): MeteoriteMaterial {
  // Cycle smoothly so consecutive levels ALWAYS have a visibly different material!
  if (level === 1) return 'iron';
  if (level === 2) return 'copper';
  if (level === 3) return 'gold';
  if (level === 4) return 'cryo';
  if (level === 5) return 'volcanic';
  if (level === 6) return 'emerald';
  if (level === 7) return 'quantum';
  const prevIdx = (level - 2) % MATERIAL_ORDER.length;
  const rng = createRng(level * 92821 + 137);
  let idx = Math.floor(rng() * MATERIAL_ORDER.length);
  if (idx === prevIdx) idx = (idx + 1 + Math.floor(rng() * 3)) % MATERIAL_ORDER.length;
  return MATERIAL_ORDER[idx];
}

function generateCracks(rng: () => number, count: number): CrackSegment[] {
  const cracks: CrackSegment[] = [];
  for (let i = 0; i < count; i++) {
    const startAngle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.5;
    const startR = 0.08 + rng() * 0.2;
    const pts: { x: number; y: number }[] = [
      { x: Math.cos(startAngle) * startR, y: Math.sin(startAngle) * startR },
    ];
    let ang = startAngle;
    let r = startR;
    const segs = 4 + Math.floor(rng() * 3);
    for (let s = 0; s < segs; s++) {
      r += 0.11 + rng() * 0.12;
      ang += (rng() - 0.5) * 0.72;
      pts.push({
        x: Math.cos(ang) * Math.min(0.84, r),
        y: Math.sin(ang) * Math.min(0.84, r),
      });
    }
    const threshold = i % 3 === 0 ? 0.85 : i % 3 === 1 ? 0.62 : 0.38;
    cracks.push({
      points: pts,
      threshold,
      width: 1.5 + rng() * 1.4,
    });
  }
  return cracks;
}

export function generateMeteorite(
  totalLevel: number,
  event: DailyEventDef,
  creditMultiplier = 1,
  crystalMultiplier = 1,
): GeneratedMeteorite {
  const safeLevel = Math.max(1, Math.floor(totalLevel));
  const { galaxy, sector, isBoss } = getLevelInfo(safeLevel);
  const biome = getBiomeForLevel(safeLevel);
  const rng = createRng(safeLevel * 7919 + 4201);

  const material = pickMaterialForLevel(safeLevel);
  const tpl = MATERIAL_TEMPLATES[material];
  const baseName = tpl.names[Math.floor(rng() * tpl.names.length)];
  const adj = galaxy > 1 || isBoss
    ? `${isBoss ? 'Kolossaler ' : `${LEVEL_ADJECTIVES[Math.floor(rng() * LEVEL_ADJECTIVES.length)]} `}`
    : '';
  const materialName = `${adj}${baseName}`;

  // Unique material tint, brightness & contrast per level (infinite variety!)
  const hueSpan = tpl.hueRange[1] - tpl.hueRange[0];
  const filterHue = Math.round(tpl.hueRange[0] + rng() * hueSpan + (galaxy > 2 ? ((galaxy * 23) % 60) - 30 : 0));
  const filterSat = 0.92 + rng() * 0.42;
  const filterBright = 0.94 + rng() * 0.24;
  const filterContrast = 1.02 + rng() * 0.22;

  // Non-uniform boulder silhouette so every meteorite feels hand-sculpted
  const aspectX = 0.9 + rng() * 0.22;
  const aspectY = 0.9 + rng() * 0.22;
  // Asteroids visibly grow larger as the level climbs (compact starter -> colossal late-game, safely bounded)
  const levelGrowth = 0.76 + Math.min(0.48, Math.log2(safeLevel + 1) * 0.105);
  const radiusScale = Math.min(1.32, levelGrowth * (isBoss ? 1.1 : 0.96 + rng() * 0.08));

  // Orbital rings & moonlets evolve with level & bosses
  const hasRing = isBoss || (safeLevel >= 6 && rng() < 0.38);
  const ringTilt = -0.38 + rng() * 0.76;
  const moonletCount = isBoss ? 2 + (galaxy >= 3 ? 1 : 0) : safeLevel >= 8 && rng() < 0.45 ? 1 : 0;
  const moonlets: MoonletDef[] = Array.from({ length: moonletCount }, (_, i) => ({
    angle: (i / Math.max(1, moonletCount)) * Math.PI * 2 + rng(),
    orbitMult: 1.24 + rng() * 0.2,
    size: 7 + rng() * 6,
    speed: (i % 2 === 0 ? 1 : -1) * (0.38 + rng() * 0.3),
    color: tpl.shardEdgeColor,
  }));

  // Steepening resistance curve: HP outpaces credits so Prestige + Skill Tree become essential
  const baseHp = Math.round(
    100 * Math.pow(1.58, safeLevel - 1) * (1 + (galaxy - 1) * 0.45) * (isBoss ? 2.4 : 1),
  );

  // Balanced credit stream (grows softer than HP & galaxy step)
  const totalCreditReward = Math.max(
    10,
    Math.round(
      12 * Math.pow(1.36, safeLevel - 1) * (1 + (galaxy - 1) * 0.14) * creditMultiplier * (isBoss ? 2.2 : 1),
    ),
  );
  const clearBonusCredits = Math.round(totalCreditReward * 0.3);
  const clearBonusCrystals = Math.max(
    isBoss ? 6 : 2,
    Math.round(
      (isBoss ? 6 + galaxy * 2 : 2 + Math.floor(galaxy / 2)) *
        crystalMultiplier *
        event.crystalChanceMult,
    ),
  );

  const gPal = GALAXY_DIORAMAS[(galaxy - 1) % GALAXY_DIORAMAS.length];
  const diorama: GalaxyDiorama = {
    ...gPal,
    planetX: rng() < 0.5 ? 0.17 + rng() * 0.12 : 0.72 + rng() * 0.14,
    planetY: 0.22 + rng() * 0.18,
    planetRadiusNorm: 0.15 + rng() * 0.08,
  };

  const coreOuterColor =
    material === 'cryo'
      ? '#0EA5E9'
      : material === 'emerald'
      ? '#10B981'
      : material === 'quantum'
      ? '#A855F7'
      : material === 'gold'
      ? '#F59E0B'
      : '#EA580C';
  const coreHotColor =
    material === 'cryo'
      ? '#E0F2FE'
      : material === 'emerald'
      ? '#D1FAE5'
      : material === 'quantum'
      ? '#F3E8FF'
      : '#FEF08A';

  return {
    totalLevel: safeLevel,
    galaxy,
    sector,
    isBoss,
    biome,
    material,
    materialName,
    rotationSeed: rng() * Math.PI * 2,
    rotationSpeed: (rng() < 0.5 ? 1 : -1) * (0.032 + rng() * 0.035),
    aspectX,
    aspectY,
    radiusScale,
    hasRing,
    ringTilt,
    ringColor: tpl.ringColor,
    moonlets,
    filterHue,
    filterSat,
    filterBright,
    filterContrast,
    glowColor: tpl.glowColor,
    crackColor: tpl.crackColor,
    coreOuterColor,
    coreHotColor,
    shardColor: tpl.shardColor,
    shardEdgeColor: tpl.shardEdgeColor,
    hp: baseHp,
    maxHp: baseHp,
    totalCreditReward,
    clearBonusCredits,
    clearBonusCrystals,
    cracks: generateCracks(rng, isBoss ? 9 : 6 + (safeLevel % 3)),
    diorama,
  };
}
