export type TabId = 'mine' | 'ship' | 'tech' | 'quests' | 'hub';

export type ShipSubTab = 'modules' | 'ships' | 'drones';
export type TechSubTab = 'skills' | 'prestige';
export type HubSubTab = 'shop' | 'stats' | 'leaderboard';

export type BuyMultiplier = 1 | 10 | 100 | 'max';

export type BlockKind = 'rock' | 'gold' | 'energy' | 'plasma' | 'boss';

export type WeaponId = 'drill' | 'laser' | 'saws' | 'chain' | 'mortar' | 'satellite';

export type ShipModuleId = 'drillPower' | 'hullArmor' | 'reactor' | 'thrusters' | 'scanner' | 'cargo';

export type ShipClassId =
  | 'pod'
  | 'cutter'
  | 'harvester'
  | 'breaker'
  | 'dreadnought'
  | 'valkyrie'
  | 'leviathan'
  | 'titan';

export type DroneId = 'scout' | 'laserBee' | 'bomber' | 'crystalSeeker' | 'hauler' | 'quantumSwarm';

export type SkillBranchId = 'core' | 'drill' | 'weapons' | 'fleet' | 'economy';

export type CosmeticId = 'standard' | 'amberForge' | 'cryoArc' | 'emeraldCore' | 'solarFlare';

export type MeteoriteMaterial =
  | 'iron'
  | 'gold'
  | 'cryo'
  | 'volcanic'
  | 'copper'
  | 'emerald'
  | 'quantum';

export interface BiomeDef {
  id: string;
  name: string;
  subtitle: string;
  rockFill: string;
  rockEdge: string;
  rockCrack: string;
  goldFill: string;
  energyFill: string;
  plasmaFill: string;
  bossFill: string;
  glowColor: string;
  nebulaTint: string;
}

export interface AsteroidBlock {
  id: number;
  gx: number;
  gy: number;
  /** Organic polar position on the photorealistic asteroid surface */
  angle: number;
  radiusNorm: number;
  sizeScale: number;
  kind: BlockKind;
  hp: number;
  maxHp: number;
  reward: number;
  crystalReward: number;
  alive: boolean;
  hitFlash: number;
  seed: number;
}

export interface PrestigeRankDef {
  rank: number;
  title: string;
  minLifetimeCredits: number;
  bonusCores: number;
  permanentMultiplier: number;
  accentHex: string;
  perkText: string;
}

export interface ShipModuleDef {
  id: ShipModuleId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  effectPerLevel: string;
  maxLevel?: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  description: string;
  unlockCost: number;
  baseCost: number;
  costScale: number;
  baseDps: number;
  cooldown: number;
  color: string;
  rangeLabel: string;
}

export interface ShipClassDef {
  id: ShipClassId;
  name: string;
  tier: number;
  description: string;
  unlockCost: number;
  damageMultiplier: number;
  speedBonus: number;
  hullColor: string;
  accentColor: string;
}

export interface DroneDef {
  id: DroneId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  baseDps: number;
  creditBonusPerUnit: number;
  crystalBonusPerUnit: number;
  color: string;
  maxCount: number;
}

export interface SkillNodeDef {
  id: string;
  branch: SkillBranchId;
  ring: number;
  angleDeg: number;
  x: number;
  y: number;
  row: number;
  col: number;
  name: string;
  description: string;
  maxRank: number;
  baseCoreCost: number;
  costStep: number;
  requires?: string[];
  effectLabel: string;
}

export interface DailyEventDef {
  id: string;
  name: string;
  description: string;
  modifierLabel: string;
  damageMult: number;
  creditMult: number;
  goldChanceMult: number;
  crystalChanceMult: number;
  explosionRadiusBonus: number;
  attackSpeedMult: number;
  critChanceBonus: number;
  accentHex: string;
}

export interface QuestDef {
  id: string;
  kind: 'daily' | 'milestone';
  title: string;
  metric: keyof PlayerStats | 'totalLevel' | 'prestigeRank' | 'prestigeCount';
  target: number;
  creditReward: number;
  crystalReward: number;
  coreReward?: number;
}

export interface ShopItemDef {
  id: string;
  category: 'boost' | 'warp' | 'relic' | 'cosmetic';
  name: string;
  description: string;
  currency: 'credits' | 'crystals';
  cost: number;
  cosmeticId?: CosmeticId;
  buffDurationSec?: number;
  buffKey?: 'overdrive' | 'goldRush' | 'rapidFire';
  warpSeconds?: number;
  relicKey?: 'permDamage' | 'permCredits' | 'offlineCap' | 'critMaster';
}

export interface CosmeticThemeDef {
  id: CosmeticId;
  name: string;
  description: string;
  beamColor: string;
  shipTrim: string;
  explosionColor: string;
}

export interface ActiveBuffs {
  overdriveUntil: number;
  goldRushUntil: number;
  rapidFireUntil: number;
}

export interface PermanentRelics {
  permDamage: number;
  permCredits: number;
  offlineCap: number;
  critMaster: number;
}

export interface PlayerStats {
  totalTaps: number;
  totalCrits: number;
  blocksDestroyed: number;
  goldBlocksDestroyed: number;
  crystalBlocksDestroyed: number;
  plasmaExplosions: number;
  asteroidsCleared: number;
  bossesCleared: number;
  upgradesBought: number;
  peakDps: number;
  highestHit: number;
  droneCreditsEarned: number;
  offlineCreditsEarned: number;
  offlineSecondsEarned: number;
  playTimeSeconds: number;
}

export interface GameState {
  version: number;
  callsign: string;
  credits: number;
  lifetimeCredits: number;
  runCredits: number;
  quantumCrystals: number;
  quantumCores: number;
  totalQuantumCoresEarned: number;
  totalLevel: number;
  highestLevel: number;
  runHighestLevel?: number;
  autoAdvance: boolean;
  prestigeRank: number;
  prestigeCount: number;
  runMiningSeconds: number;
  runAsteroidsCleared: number;
  shipModules: Record<ShipModuleId, number>;
  weapons: Record<WeaponId, number>;
  ownedShips: ShipClassId[];
  activeShip: ShipClassId;
  drones: Record<DroneId, number>;
  skillNodes: Record<string, number>;
  ownedCosmetics: CosmeticId[];
  activeCosmetic: CosmeticId;
  relics: PermanentRelics;
  activeBuffs: ActiveBuffs;
  dailyResetKey: string;
  dailyStartStats: {
    blocksDestroyed: number;
    totalTaps: number;
    plasmaExplosions: number;
    asteroidsCleared: number;
    goldBlocksDestroyed: number;
    upgradesBought: number;
  };
  claimedDailyQuests: string[];
  claimedMilestones: string[];
  stats: PlayerStats;
  cheatUsed: boolean;
  excludeCheatsFromBoard: boolean;
  soundMuted: boolean;
  musicMuted?: boolean;
  lastSavedAt: number;
}

export interface OfflineReport {
  elapsedSeconds: number;
  cappedSeconds: number;
  creditsEarned: number;
  crystalsEarned: number;
  blocksCleared: number;
  levelsGained: number;
}

export interface LeaderboardEntry {
  uid: string;
  callsign: string;
  prestigeRank: number;
  prestigeTitle: string;
  highestLevel: number;
  lifetimeCredits: number;
  peakDps: number;
  asteroidsCleared: number;
  activeShipName: string;
  isPublic: boolean;
  updatedAt?: string;
}

export type LeaderboardSort = 'highestLevel' | 'prestigeRank' | 'lifetimeCredits' | 'peakDps';

export interface PrestigeCoreBreakdown {
  creditCores: number;
  enduranceCores: number;
  depthCores: number;
  rankBonusCores: number;
  skillMultiplier: number;
  totalCores: number;
  nextEnduranceInSec: number;
}

export interface DerivedStats {
  totalDps: number;
  shipDps: number;
  droneDps: number;
  tapDamage: number;
  critChance: number;
  critMultiplier: number;
  creditMultiplier: number;
  crystalMultiplier: number;
  attackSpeedMultiplier: number;
  orbitSpeedMultiplier: number;
  explosionRadiusTiles: number;
  offlineCapHours: number;
  prestigeMultiplier: number;
  prestigeCreditMultiplier: number;
  nextPrestigeCores: number;
  coreBreakdown: PrestigeCoreBreakdown;
  activeEvent: DailyEventDef;
  activeBuffsNow: {
    overdrive: boolean;
    goldRush: boolean;
    rapidFire: boolean;
  };
  weaponDps: Record<WeaponId, number>;
  weaponCooldowns: Record<WeaponId, number>;
}
