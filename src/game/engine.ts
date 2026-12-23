import {
  DRONES,
  PRESTIGE_RANKS,
  SHIP_CLASSES,
  SKILL_NODES,
  WEAPONS,
  getDailyEvent,
} from './catalog';
import { getTodayKey } from './format';
import { DerivedStats, DroneId, GameState, OfflineReport, PrestigeCoreBreakdown, ShipModuleId, WeaponId } from './types';

export const SAVE_STORAGE_KEY = 'orbital_tycoon_save_v1';
export const GAME_VERSION = 1;
export const PRESTIGE_MIN_LEVEL = 10;

export function createInitialState(): GameState {
  return {
    version: GAME_VERSION,
    callsign: 'Kommandant',
    credits: 0,
    lifetimeCredits: 0,
    runCredits: 0,
    quantumCrystals: 25,
    quantumCores: 0,
    totalQuantumCoresEarned: 0,
    totalLevel: 1,
    highestLevel: 1,
    runHighestLevel: 1,
    autoAdvance: true,
    prestigeRank: 1,
    prestigeCount: 0,
    runMiningSeconds: 0,
    runAsteroidsCleared: 0,
    shipModules: {
      drillPower: 0,
      hullArmor: 0,
      reactor: 0,
      thrusters: 0,
      scanner: 0,
      cargo: 0,
    },
    weapons: {
      drill: 1,
      laser: 0,
      saws: 0,
      chain: 0,
      mortar: 0,
      satellite: 0,
    },
    ownedShips: ['pod'],
    activeShip: 'pod',
    drones: {
      scout: 0,
      laserBee: 0,
      bomber: 0,
      crystalSeeker: 0,
      hauler: 0,
      quantumSwarm: 0,
    },
    skillNodes: {},
    ownedCosmetics: ['standard'],
    activeCosmetic: 'standard',
    relics: {
      permDamage: 0,
      permCredits: 0,
      offlineCap: 0,
      critMaster: 0,
    },
    activeBuffs: {
      overdriveUntil: 0,
      goldRushUntil: 0,
      rapidFireUntil: 0,
    },
    dailyResetKey: getTodayKey(),
    dailyStartStats: {
      blocksDestroyed: 0,
      totalTaps: 0,
      plasmaExplosions: 0,
      asteroidsCleared: 0,
      goldBlocksDestroyed: 0,
      upgradesBought: 0,
    },
    claimedDailyQuests: [],
    claimedMilestones: [],
    stats: {
      totalTaps: 0,
      totalCrits: 0,
      blocksDestroyed: 0,
      goldBlocksDestroyed: 0,
      crystalBlocksDestroyed: 0,
      plasmaExplosions: 0,
      asteroidsCleared: 0,
      bossesCleared: 0,
      upgradesBought: 0,
      peakDps: 0,
      highestHit: 0,
      droneCreditsEarned: 0,
      offlineCreditsEarned: 0,
      offlineSecondsEarned: 0,
      playTimeSeconds: 0,
    },
    cheatUsed: false,
    excludeCheatsFromBoard: true,
    soundMuted: false,
    musicMuted: false,
    lastSavedAt: Date.now(),
  };
}

export function normalizeState(raw: Partial<GameState> | null | undefined): GameState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;

  const num = (v: unknown, fallback: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;

  const merged: GameState = {
    ...base,
    ...raw,
    callsign:
      typeof raw.callsign === 'string' && raw.callsign.trim().length >= 2
        ? raw.callsign.trim().slice(0, 24)
        : base.callsign,
    credits: num(raw.credits, 0),
    lifetimeCredits: num(raw.lifetimeCredits, 0),
    runCredits: num(raw.runCredits, 0),
    quantumCrystals: num(raw.quantumCrystals, 25),
    quantumCores: num(raw.quantumCores, 0),
    totalQuantumCoresEarned: num(raw.totalQuantumCoresEarned, 0),
    totalLevel: Math.max(1, Math.floor(num(raw.totalLevel, 1, 1))),
    highestLevel: Math.max(1, Math.floor(num(raw.highestLevel, 1, 1))),
    runHighestLevel: Math.max(
      1,
      Math.floor(num(raw.runHighestLevel, Math.max(1, Math.floor(num(raw.totalLevel, 1, 1))), 1)),
    ),
    prestigeRank: Math.max(1, Math.min(1_000_000, Math.floor(num(raw.prestigeRank, 1, 1)))),
    prestigeCount: Math.floor(num(raw.prestigeCount, 0)),
    runMiningSeconds: num(raw.runMiningSeconds, 0),
    runAsteroidsCleared: Math.floor(num(raw.runAsteroidsCleared, 0)),
    shipModules: { ...base.shipModules, ...(raw.shipModules ?? {}) },
    weapons: { ...base.weapons, ...(raw.weapons ?? {}) },
    ownedShips: Array.isArray(raw.ownedShips) && raw.ownedShips.length > 0 ? raw.ownedShips : base.ownedShips,
    drones: { ...base.drones, ...(raw.drones ?? {}) },
    skillNodes: raw.skillNodes && typeof raw.skillNodes === 'object' ? raw.skillNodes : {},
    ownedCosmetics:
      Array.isArray(raw.ownedCosmetics) && raw.ownedCosmetics.length > 0
        ? raw.ownedCosmetics
        : base.ownedCosmetics,
    relics: { ...base.relics, ...(raw.relics ?? {}) },
    activeBuffs: { ...base.activeBuffs, ...(raw.activeBuffs ?? {}) },
    dailyStartStats: { ...base.dailyStartStats, ...(raw.dailyStartStats ?? {}) },
    claimedDailyQuests: Array.isArray(raw.claimedDailyQuests) ? raw.claimedDailyQuests : [],
    claimedMilestones: Array.isArray(raw.claimedMilestones) ? raw.claimedMilestones : [],
    stats: { ...base.stats, ...(raw.stats ?? {}) },
    autoAdvance: true,
    cheatUsed: Boolean(raw.cheatUsed),
    excludeCheatsFromBoard: raw.excludeCheatsFromBoard !== undefined ? Boolean(raw.excludeCheatsFromBoard) : true,
    soundMuted: Boolean(raw.soundMuted),
    musicMuted: Boolean(raw.musicMuted),
    lastSavedAt: num(raw.lastSavedAt, Date.now()),
  };

  // Ensure starter weapon and ship remain unlocked
  if (merged.weapons.drill < 1) merged.weapons.drill = 1;
  if (!merged.ownedShips.includes('pod')) merged.ownedShips.push('pod');
  if (!merged.ownedShips.includes(merged.activeShip)) merged.activeShip = 'pod';
  if (!merged.ownedCosmetics.includes('standard')) merged.ownedCosmetics.push('standard');
  if (merged.highestLevel < merged.totalLevel) merged.highestLevel = merged.totalLevel;
  if ((merged.runHighestLevel ?? 1) < merged.totalLevel) merged.runHighestLevel = merged.totalLevel;

  // Daily rollover check
  const today = getTodayKey();
  if (merged.dailyResetKey !== today) {
    merged.dailyResetKey = today;
    merged.dailyStartStats = {
      blocksDestroyed: merged.stats.blocksDestroyed,
      totalTaps: merged.stats.totalTaps,
      plasmaExplosions: merged.stats.plasmaExplosions,
      asteroidsCleared: merged.stats.asteroidsCleared,
      goldBlocksDestroyed: merged.stats.goldBlocksDestroyed,
      upgradesBought: merged.stats.upgradesBought,
    };
    merged.claimedDailyQuests = [];
  }

  return merged;
}

export function getSkillRank(state: GameState, id: string): number {
  return Math.max(0, Math.floor(state.skillNodes[id] ?? 0));
}

export function getSkillDiscountMultiplier(state: GameState): number {
  const r1 = getSkillRank(state, 'e_r2b') * 0.04;
  const r2 = getSkillRank(state, 'e_r3c') * 0.05;
  const r3 = getSkillRank(state, 'e_r4d') * 0.05;
  return Math.max(0.45, 1 - (r1 + r2 + r3));
}

export function getBossDamageSkillMultiplier(state: GameState): number {
  const b1 = getSkillRank(state, 'd_r3b') * 0.35;
  const b2 = getSkillRank(state, 'd_r4b') * 0.5;
  const b3 = getSkillRank(state, 'd_r5b') * 0.8;
  return 1 + b1 + b2 + b3;
}

export function getStarterCreditsFromSkills(state: GameState): number {
  const s1 = getSkillRank(state, 'e_r3b');
  const s2 = getSkillRank(state, 'e_r4c');
  if (s1 <= 0 && s2 <= 0) return 0;
  return Math.round(180 * s1 * Math.pow(1.9, Math.max(0, s1 - 1)) + 900 * s2 * Math.pow(2.2, Math.max(0, s2 - 1)));
}

export function getDiscountedCost(state: GameState, baseCost: number): number {
  return Math.max(1, Math.ceil(baseCost * getSkillDiscountMultiplier(state)));
}

export function getTotalDroneCount(state: GameState): number {
  return Object.values(state.drones).reduce((sum, n) => sum + (n || 0), 0);
}

/**
 * Counts how many damage-doubling milestones a level has reached:
 * 10, 25, 50, 100, 150, 200, 250, 300, ...
 */
export function countDamageMilestones(level: number): number {
  const lvl = Math.max(0, Math.floor(level));
  if (lvl < 10) return 0;
  if (lvl < 25) return 1;
  if (lvl < 50) return 2;
  if (lvl < 100) return 3;
  return 4 + Math.floor((lvl - 100) / 50);
}

export function getMilestoneMultiplier(level: number): number {
  return Math.pow(2, Math.min(200, countDamageMilestones(level)));
}

export function getPrevDamageMilestone(level: number): number {
  const lvl = Math.max(0, Math.floor(level));
  if (lvl < 10) return 0;
  if (lvl < 25) return 10;
  if (lvl < 50) return 25;
  if (lvl < 100) return 50;
  return 100 + Math.floor((lvl - 100) / 50) * 50;
}

export function getNextDamageMilestone(level: number): number {
  const lvl = Math.max(0, Math.floor(level));
  if (lvl < 10) return 10;
  if (lvl < 25) return 25;
  if (lvl < 50) return 50;
  if (lvl < 100) return 100;
  return 100 + (Math.floor((lvl - 100) / 50) + 1) * 50;
}

export function computeDerivedStats(state: GameState, now = Date.now()): DerivedStats {
  const event = getDailyEvent(new Date(now));
  const activeShipDef = SHIP_CLASSES.find((s) => s.id === state.activeShip) ?? SHIP_CLASSES[0];

  const activeBuffsNow = {
    overdrive: state.activeBuffs.overdriveUntil > now,
    goldRush: state.activeBuffs.goldRushUntil > now,
    rapidFire: state.activeBuffs.rapidFireUntil > now,
  };

  // Quantenkerne give ZERO passive bonus (pure Skill-Tree currency) & no Prestige Ranks exist!
  // Permanent growth comes exclusively from unlocked Skill-Tree nodes.
  const skRoot = 1 + getSkillRank(state, 'root') * 0.15;
  const skDrill = 1 + getSkillRank(state, 'd_r1') * 0.2 + getSkillRank(state, 'd_r5a') * 0.55;
  const skGlobalApex =
    (1 + getSkillRank(state, 'd_r5c') * 0.4) *
    (1 + getSkillRank(state, 'f_r5c') * 0.45) *
    (1 + getSkillRank(state, 'e_r5d') * 0.5);
  const skAllWeapons =
    (1 + getSkillRank(state, 'd_r3a') * 0.18) * (1 + getSkillRank(state, 'w_r5c') * 0.6);

  // Per-weapon skill multipliers
  const skWeaponMult: Record<WeaponId, number> = {
    drill: 1 + getSkillRank(state, 'd_r2a') * 0.25 + getSkillRank(state, 'd_r4a') * 0.4,
    laser: 1 + getSkillRank(state, 'w_r2a') * 0.3 + getSkillRank(state, 'w_r5a') * 0.65,
    saws: 1 + getSkillRank(state, 'w_r2b') * 0.3,
    chain: 1 + getSkillRank(state, 'w_r3a') * 0.35 + getSkillRank(state, 'w_r5a') * 0.65,
    mortar:
      1 +
      getSkillRank(state, 'w_r3c') * 0.35 +
      getSkillRank(state, 'w_r4d') * 0.35 +
      getSkillRank(state, 'w_r5b') * 0.75,
    satellite: 1 + getSkillRank(state, 'w_r4b') * 0.45 + getSkillRank(state, 'w_r5b') * 0.75,
  };

  // Milestone amplifier from Skill Tree (boosts 10/25/50/100+ doublings!)
  const milestoneSkillBoost =
    1 + getSkillRank(state, 'd_r4d') * 0.25 + getSkillRank(state, 'd_r5c') * 0.15;

  // Displayed permanent multiplier in stats (purely from Skill-Tree global boosts)
  const prestigeMultiplier = skRoot * skGlobalApex;
  const prestigeCreditMultiplier = 1 + getSkillRank(state, 'e_r5d') * 0.5;

  // Ship module bonuses (drillPower scales linearly +15%/lvl and doubles at 10, 25, 50, 100, 150, ...)
  const drillMilestones = countDamageMilestones(state.shipModules.drillPower);
  const drillMilestoneFactor =
    drillMilestones > 0 ? Math.pow(2, Math.min(200, drillMilestones)) * milestoneSkillBoost : 1;
  const drillModMult = (1 + state.shipModules.drillPower * 0.15) * drillMilestoneFactor;
  const reactorSpeedMult = 1 + state.shipModules.reactor * 0.03;
  const thrusterOrbitMult = 1 + state.shipModules.thrusters * 0.04;
  const cargoMult = 1 + state.shipModules.cargo * 0.12;

  // Attack speed skills
  const skSpeed = 1 + getSkillRank(state, 'w_r1') * 0.12 + getSkillRank(state, 'w_r4a') * 0.16;

  // Crit skills
  const skCritChance = getSkillRank(state, 'd_r3c') * 0.03 + getSkillRank(state, 'w_r4c') * 0.04;
  const skCritMult = getSkillRank(state, 'd_r3c') * 0.15 + getSkillRank(state, 'w_r4c') * 0.25;

  // Explosion radius skills
  const skRadius = getSkillRank(state, 'w_r3b') * 0.35 + getSkillRank(state, 'w_r4d') * 0.25;

  // Tap damage skills
  const skTap = 1 + getSkillRank(state, 'd_r2b') * 0.3 + getSkillRank(state, 'd_r4c') * 0.6;

  // Drone & Fleet skills
  const totalDrones = Math.min(50, getTotalDroneCount(state));
  const skDroneDmg =
    (1 +
      getSkillRank(state, 'f_r1') * 0.22 +
      getSkillRank(state, 'f_r3a') * 0.3 +
      getSkillRank(state, 'f_r4a') * 0.2 +
      getSkillRank(state, 'f_r5a') * 0.65) *
    (getSkillRank(state, 'f_r5b') > 0 ? Math.pow(1.55, getSkillRank(state, 'f_r5b')) : 1);
  const skOrbit =
    1 +
    getSkillRank(state, 'f_r2a') * 0.14 +
    getSkillRank(state, 'f_r4a') * 0.16 +
    getSkillRank(state, 'f_r5c') * 0.2;
  const skSynergy =
    1 + (getSkillRank(state, 'f_r3b') * 0.02 + getSkillRank(state, 'f_r4b') * 0.03) * totalDrones;

  // Credit, Crystal & Offline skills
  const skCredits =
    (1 +
      getSkillRank(state, 'e_r1') * 0.2 +
      getSkillRank(state, 'f_r2b') * 0.18 +
      getSkillRank(state, 'e_r3a') * 0.22 +
      getSkillRank(state, 'e_r4b') * 0.35 +
      getSkillRank(state, 'e_r5a') * 0.55) *
    (getSkillRank(state, 'f_r5b') > 0 ? Math.pow(1.55, getSkillRank(state, 'f_r5b')) : 1);
  const skCrystals =
    1 + getSkillRank(state, 'f_r4c') * 0.22 + getSkillRank(state, 'e_r5c') * 0.35;
  const skOffline = getSkillRank(state, 'f_r3c') * 2 + getSkillRank(state, 'f_r4d') * 3;

  // Relics (reset on strict Prestige unless bought again)
  const relicDmg = 1 + state.relics.permDamage * 0.25;
  const relicCredits = 1 + state.relics.permCredits * 0.25;
  const relicOffline = state.relics.offlineCap * 4;
  const relicCritChance = state.relics.critMaster * 0.05;
  const relicCritMult = state.relics.critMaster * 0.25;

  // Attack speed multiplier
  const attackSpeedMultiplier =
    reactorSpeedMult * skSpeed * event.attackSpeedMult * (activeBuffsNow.rapidFire ? 1.8 : 1);

  const orbitSpeedMultiplier = (1 + activeShipDef.speedBonus) * thrusterOrbitMult * skOrbit;

  // Damage multiplier shared by ship weapons
  const globalDamageMult =
    activeShipDef.damageMultiplier *
    drillModMult *
    skRoot *
    skDrill *
    skGlobalApex *
    skSynergy *
    relicDmg *
    event.damageMult *
    (activeBuffsNow.overdrive ? 2 : 1);

  // Per-weapon DPS & cooldown
  const weaponDps = {} as Record<WeaponId, number>;
  const weaponCooldowns = {} as Record<WeaponId, number>;
  let shipDps = 0;

  for (const w of WEAPONS) {
    const lvl = state.weapons[w.id] ?? 0;
    if (lvl <= 0) {
      weaponDps[w.id] = 0;
      weaponCooldowns[w.id] = w.cooldown;
    } else {
      // Linear scaling per level (+baseDps each level) with 2× doubling at 10, 25, 50, 100, 150, 200, ...
      const mCount = countDamageMilestones(lvl);
      const mMult = mCount > 0 ? Math.pow(2, Math.min(200, mCount)) * milestoneSkillBoost : 1;
      const levelScaling = lvl * mMult;
      const dps =
        w.baseDps *
        levelScaling *
        globalDamageMult *
        skAllWeapons *
        skWeaponMult[w.id] *
        attackSpeedMultiplier;
      weaponDps[w.id] = dps;
      weaponCooldowns[w.id] = Math.max(0.14, w.cooldown / Math.pow(attackSpeedMultiplier, 0.65));
      shipDps += dps;
    }
  }

  // Drones
  let droneDps = 0;
  let droneCreditBonus = 0;
  let droneCrystalBonus = 0;
  for (const d of DRONES) {
    const count = state.drones[d.id] ?? 0;
    if (count > 0) {
      droneDps +=
        d.baseDps *
        count *
        skRoot *
        skGlobalApex *
        skDroneDmg *
        skSynergy *
        relicDmg *
        event.damageMult *
        (activeBuffsNow.overdrive ? 2 : 1) *
        (activeBuffsNow.rapidFire ? 1.5 : 1);
      droneCreditBonus += count * d.creditBonusPerUnit;
      droneCrystalBonus += count * d.crystalBonusPerUnit;
    }
  }

  const totalDps = shipDps + droneDps;

  // Tap damage starts at exactly 1 and scales cleanly with drill & weapon upgrades + milestones
  const tapDamage = Math.max(1 * globalDamageMult, shipDps) * skTap;

  const critChance = Math.min(
    0.8,
    0.05 + state.shipModules.scanner * 0.012 + skCritChance + relicCritChance + event.critChanceBonus,
  );
  const critMultiplier = 1.9 + state.shipModules.scanner * 0.06 + skCritMult + relicCritMult;

  const creditMultiplier =
    cargoMult *
    (1 + droneCreditBonus) *
    skCredits *
    prestigeCreditMultiplier *
    relicCredits *
    event.creditMult *
    (activeBuffsNow.goldRush ? 2.2 : 1);

  const crystalMultiplier = (1 + droneCrystalBonus) * skCrystals;

  const explosionRadiusTiles = 1.65 + skRadius + event.explosionRadiusBonus;

  const offlineCapHours = 4 + (state.shipModules.reactor * 10) / 60 + skOffline + relicOffline;

  const coreBreakdown = computeCoreBreakdown(state);
  const nextPrestigeCores = coreBreakdown.totalCores;

  return {
    totalDps,
    shipDps,
    droneDps,
    tapDamage,
    critChance,
    critMultiplier,
    creditMultiplier,
    crystalMultiplier,
    attackSpeedMultiplier,
    orbitSpeedMultiplier,
    explosionRadiusTiles,
    offlineCapHours,
    prestigeMultiplier,
    prestigeCreditMultiplier,
    nextPrestigeCores,
    coreBreakdown,
    activeEvent: event,
    activeBuffsNow,
    weaponDps,
    weaponCooldowns,
  };
}

/**
 * Balanced Prestige Quantum Core calculation (NO Prestige Ranks!):
 * Strictly gated behind Level 10 in the current run. Uses a calm logarithmic
 * credit curve so even huge credit spikes can never dump hundreds of cores early,
 * rewards pushing past Level 10, and grants a slow endurance bonus over time.
 */
export function computeCoreBreakdown(state: GameState): PrestigeCoreBreakdown {
  const runHighest = Math.max(1, state.runHighestLevel ?? state.totalLevel);
  const skillMultiplier =
    1 +
    getSkillRank(state, 'e_r2a') * 0.1 +
    getSkillRank(state, 'e_r4a') * 0.15 +
    getSkillRank(state, 'e_r5b') * 0.2;

  const miningSec = Math.max(0, state.runMiningSeconds || 0);
  const rawEndurance = Math.floor(Math.sqrt(miningSec / 900));
  const nextEnduranceSecRequired = Math.pow(rawEndurance + 1, 2) * 900;
  const nextEnduranceInSec = Math.max(5, Math.ceil(nextEnduranceSecRequired - miningSec));

  if (runHighest < PRESTIGE_MIN_LEVEL) {
    return {
      creditCores: 0,
      enduranceCores: 0,
      depthCores: 0,
      rankBonusCores: 0,
      skillMultiplier,
      totalCores: 0,
      nextEnduranceInSec,
    };
  }

  // Calm log10 curve: Lvl 10 (~900 Cr) -> 0–1 K, Lvl 20 (~23K) -> 6 K, Lvl 50 (~320M) -> 58 K, Lvl 100 -> 243 K
  const creditCores =
    state.runCredits >= 800
      ? Math.floor(Math.pow(Math.log10(state.runCredits / 400 + 1), 1.85) * 2.2)
      : 0;

  // Endurance bonus: 1st core at 15 min, 2nd at 60 min, 3rd at 135 min (never exploitable early)
  const enduranceCores = rawEndurance;

  // Depth cores reward pushing past Level 10
  const depthCores = 1 + Math.floor((runHighest - PRESTIGE_MIN_LEVEL) * 0.45);

  const totalCores = Math.max(1, Math.round((creditCores + enduranceCores + depthCores) * skillMultiplier));

  return {
    creditCores,
    enduranceCores,
    depthCores,
    rankBonusCores: 0,
    skillMultiplier,
    totalCores,
    nextEnduranceInSec,
  };
}

export function getNextEligiblePrestigeRank(_state: GameState) {
  return null;
}

export function getHighestUnlockedPrestigeRank(lifetimeCredits: number): number {
  let highest = 1;
  for (const r of PRESTIGE_RANKS) {
    if (lifetimeCredits >= r.minLifetimeCredits) {
      highest = r.rank;
    } else {
      return highest;
    }
  }
  const lastMin = PRESTIGE_RANKS[PRESTIGE_RANKS.length - 1].minLifetimeCredits;
  if (lifetimeCredits > lastMin) {
    const extra = Math.floor(Math.log(lifetimeCredits / lastMin) / Math.log(4.5));
    highest = PRESTIGE_RANKS.length + Math.max(0, Math.min(50_000, extra));
  }
  return highest;
}

export function computeOfflineReport(state: GameState, now = Date.now()): OfflineReport | null {
  const elapsedSeconds = Math.floor((now - state.lastSavedAt) / 1000);
  if (elapsedSeconds < 45) return null;
  const derived = computeDerivedStats(state, now);
  if (derived.totalDps <= 0) return null;

  const capSeconds = Math.floor(derived.offlineCapHours * 3600);
  const cappedSeconds = Math.min(elapsedSeconds, capSeconds);
  const effectiveEfficiency = 0.65;
  const totalDamageDealt = derived.totalDps * cappedSeconds * effectiveEfficiency;

  const galaxy = Math.floor((Math.max(1, state.totalLevel) - 1) / 10) + 1;
  const avgMetHp = Math.max(
    100,
    100 * Math.pow(1.58, state.totalLevel - 1) * (1 + (galaxy - 1) * 0.45),
  );
  const avgMetReward = Math.max(
    10,
    12 *
      Math.pow(1.36, state.totalLevel - 1) *
      (1 + (galaxy - 1) * 0.14) *
      derived.creditMultiplier *
      1.3,
  );
  const meteorsCleared = Math.max(1, Math.min(50_000, totalDamageDealt / avgMetHp));
  const blocksCleared = Math.max(1, Math.round(meteorsCleared * 12));
  const levelsGained = Math.min(12, Math.floor(meteorsCleared));
  const creditsEarned = Math.round(meteorsCleared * avgMetReward);
  const crystalsEarned = Math.max(0, Math.floor(meteorsCleared * 1.8 * derived.crystalMultiplier));

  return {
    elapsedSeconds,
    cappedSeconds,
    creditsEarned,
    crystalsEarned,
    blocksCleared,
    levelsGained,
  };
}

export function getSkillCost(nodeId: string, currentRank: number): number {
  const def = SKILL_NODES.find((n) => n.id === nodeId);
  if (!def) return 999999;
  return def.baseCoreCost + currentRank * def.costStep;
}

export function isSkillUnlocked(state: GameState, nodeId: string): boolean {
  const def = SKILL_NODES.find((n) => n.id === nodeId);
  if (!def) return false;
  if (!def.requires || def.requires.length === 0) return true;
  return def.requires.every((reqId) => (state.skillNodes[reqId] ?? 0) > 0);
}

export function totalSpentSkillCores(state: GameState): number {
  let sum = 0;
  for (const node of SKILL_NODES) {
    const rank = state.skillNodes[node.id] ?? 0;
    for (let i = 0; i < rank; i++) {
      sum += node.baseCoreCost + i * node.costStep;
    }
  }
  return sum;
}

export function getShipModuleCost(state: GameState, id: ShipModuleId, baseCost: number, scale: number): number {
  return getDiscountedCost(state, baseCost * Math.pow(scale, state.shipModules[id] ?? 0));
}

export function getDroneUnitCost(state: GameState, id: DroneId, baseCost: number, scale: number): number {
  return getDiscountedCost(state, baseCost * Math.pow(scale, state.drones[id] ?? 0));
}

export function getWeaponLevelCost(state: GameState, id: WeaponId, baseCost: number, scale: number): number {
  return getDiscountedCost(state, baseCost * Math.pow(scale, state.weapons[id] ?? 0));
}

export function saveLocalState(state: GameState) {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ ...state, lastSavedAt: Date.now() }));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadLocalState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialState();
    return normalizeState(JSON.parse(raw) as Partial<GameState>);
  } catch {
    return createInitialState();
  }
}
