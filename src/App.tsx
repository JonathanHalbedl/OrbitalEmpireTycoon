import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { AsteroidCanvas, LiveMeteoriteHUD, SimDelta } from './components/AsteroidCanvas';
import { DrawerId, EggIncHUD } from './components/EggIncHUD';
import { GameDrawer } from './components/GameDrawer';
import { OfflineBanner } from './components/PWAInstallButton';

const loadCheatMenuModal = () => import('./components/CheatMenuModal').then((m) => ({ default: m.CheatMenuModal }));
const loadHubPanel = () => import('./components/HubPanel').then((m) => ({ default: m.HubPanel }));
const loadOfflineModal = () => import('./components/OfflineModal').then((m) => ({ default: m.OfflineModal }));
const loadQuestsEventsPanel = () => import('./components/QuestsEventsPanel').then((m) => ({ default: m.QuestsEventsPanel }));
const loadRadialSkillTree = () => import('./components/RadialSkillTree').then((m) => ({ default: m.RadialSkillTree }));
const loadShipFleetPanel = () => import('./components/ShipFleetPanel').then((m) => ({ default: m.ShipFleetPanel }));
const loadSkillPrestigePanel = () => import('./components/SkillPrestigePanel').then((m) => ({ default: m.SkillPrestigePanel }));

const CheatMenuModal = lazy(loadCheatMenuModal);
const HubPanel = lazy(loadHubPanel);
const OfflineModal = lazy(loadOfflineModal);
const QuestsEventsPanel = lazy(loadQuestsEventsPanel);
const RadialSkillTree = lazy(loadRadialSkillTree);
const ShipFleetPanel = lazy(loadShipFleetPanel);
const SkillPrestigePanel = lazy(loadSkillPrestigePanel);
import { orbitalAudio } from './game/audio';
import {
  DAILY_QUESTS,
  MILESTONE_QUESTS,
  SHIP_CLASSES,
  SKILL_NODES,
  getPrestigeRankDef,
} from './game/catalog';
import {
  PRESTIGE_MIN_LEVEL,
  computeDerivedStats,
  computeOfflineReport,
  createInitialState,
  getDiscountedCost,
  getSkillCost,
  getStarterCreditsFromSkills,
  isSkillUnlocked,
  loadLocalState,
  saveLocalState,
  totalSpentSkillCores,
} from './game/engine';
import { formatNumber, getTodayKey } from './game/format';
import {
  CosmeticId,
  DroneId,
  GameState,
  HubSubTab,
  LeaderboardEntry,
  LeaderboardSort,
  OfflineReport,
  QuestDef,
  ShipClassId,
  ShipModuleId,
  ShopItemDef,
  WeaponId,
} from './game/types';
import {
  fetchLeaderboard,
  loadCloudState,
  loginWithGoogle,
  logoutGoogle,
  publishLeaderboardEntry,
  saveCloudState,
  subscribeAuth,
} from './lib/firebase';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => loadLocalState());
  const [activeDrawer, setActiveDrawer] = useState<DrawerId>(null);
  const [hubInitialSubTab, setHubInitialSubTab] = useState<HubSubTab>('shop');
  const [progressResetKey, setProgressResetKey] = useState(0);
  const [upgradePulseKey, setUpgradePulseKey] = useState(0);
  const [liveHUD, setLiveHUD] = useState<LiveMeteoriteHUD>({
    materialName: 'Nickel-Eisen-Chondrit',
    hp: 135,
    maxHp: 135,
    minedPct: 0,
    glowColor: '#94A3B8',
    isWarping: false,
  });

  // Modals & notifications
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [cheatOpen, setCheatOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Secret logo tap counter (7 quick taps)
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef<number | null>(null);

  // Firebase Auth & Leaderboard
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSort>('highestLevel');

  const stateRef = useRef(gameState);
  stateRef.current = gameState;

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const derived = useMemo(() => computeDerivedStats(gameState), [gameState]);

  // Keep audio mute flags and ambient music mood synced
  useEffect(() => {
    orbitalAudio.setMuted(gameState.soundMuted);
  }, [gameState.soundMuted]);

  useEffect(() => {
    orbitalAudio.setMusicMuted(Boolean(gameState.musicMuted));
  }, [gameState.musicMuted]);

  useEffect(() => {
    const galaxy = Math.floor((gameState.totalLevel - 1) / 10) + 1;
    const isBoss = gameState.totalLevel % 5 === 0;
    orbitalAudio.setSceneContext(galaxy, isBoss);
  }, [gameState.totalLevel]);

  // Unlock Web Audio + start relaxing ambient soundtrack on the first user gesture anywhere
  useEffect(() => {
    const unlockOnce = () => {
      orbitalAudio.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Startup offline report calculation & Firestore connection test
  useEffect(() => {
    const initial = loadLocalState();
    const report = computeOfflineReport(initial);
    if (report) {
      setOfflineReport(report);
    }
  }, []);

  // Periodic local save & playtime ticker
  useEffect(() => {
    const interval = window.setInterval(() => {
      setGameState((prev) => {
        const today = getTodayKey();
        const rollover = prev.dailyResetKey !== today;
        const next: GameState = {
          ...prev,
          dailyResetKey: today,
          dailyStartStats: rollover
            ? {
                blocksDestroyed: prev.stats.blocksDestroyed,
                totalTaps: prev.stats.totalTaps,
                plasmaExplosions: prev.stats.plasmaExplosions,
                asteroidsCleared: prev.stats.asteroidsCleared,
                goldBlocksDestroyed: prev.stats.goldBlocksDestroyed,
                upgradesBought: prev.stats.upgradesBought,
              }
            : prev.dailyStartStats,
          claimedDailyQuests: rollover ? [] : prev.claimedDailyQuests,
          runMiningSeconds: (prev.runMiningSeconds ?? 0) + 2,
          stats: {
            ...prev.stats,
            playTimeSeconds: prev.stats.playTimeSeconds + 2,
          },
          lastSavedAt: Date.now(),
        };
        saveLocalState(next);
        return next;
      });
    }, 2000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        saveLocalState(stateRef.current);
      }
    };
    const handleBeforeUnload = () => saveLocalState(stateRef.current);
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // Secret keyboard shortcut Ctrl + Shift + C for Cheat Menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setCheatOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Quietly warm lazy menu chunks right after first paint so opening any tab feels instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadShipFleetPanel();
      void loadRadialSkillTree();
      void loadSkillPrestigePanel();
      void loadQuestsEventsPanel();
      void loadHubPanel();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const handleLogoTap = useCallback(() => {
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current) window.clearTimeout(logoTapTimerRef.current);
    logoTapTimerRef.current = window.setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 1500);

    if (logoTapCountRef.current >= 7) {
      logoTapCountRef.current = 0;
      setCheatOpen(true);
      orbitalAudio.playUpgrade();
    }
  }, []);

  // Cloud sync helper
  const syncNow = useCallback(
    async (customState?: GameState, silent = false) => {
      if (!authUser) return;
      const target = customState ?? stateRef.current;
      setSyncBusy(true);
      try {
        await saveCloudState(target);
        if (!(target.cheatUsed && target.excludeCheatsFromBoard)) {
          await publishLeaderboardEntry(target);
        }
        const timeStr = new Date().toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncMessage(`Gespeichert um ${timeStr}`);
        if (!silent) showToast('Cloud-Spielstand synchronisiert');
      } catch {
        if (!silent) showToast('Cloud-Sync fehlgeschlagen (lokal gespeichert)');
      } finally {
        setSyncBusy(false);
      }
    },
    [authUser, showToast],
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          setSyncBusy(true);
          const cloud = await loadCloudState();
          if (cloud) {
            const local = stateRef.current;
            if (
              cloud.lifetimeCredits > local.lifetimeCredits ||
              cloud.highestLevel > local.highestLevel ||
              cloud.prestigeRank > local.prestigeRank
            ) {
              setGameState(cloud);
              saveLocalState(cloud);
              setProgressResetKey((k) => k + 1);
              showToast('Cloud-Spielstand geladen');
            } else if (local.lifetimeCredits > cloud.lifetimeCredits) {
              await saveCloudState(local);
            }
          } else {
            const seedName = user.displayName ? user.displayName.slice(0, 24) : stateRef.current.callsign;
            const nextState = { ...stateRef.current, callsign: seedName };
            setGameState(nextState);
            saveLocalState(nextState);
            await saveCloudState(nextState);
            if (!(nextState.cheatUsed && nextState.excludeCheatsFromBoard)) {
              await publishLeaderboardEntry(nextState);
            }
          }
          setLastSyncMessage('Mit Cloud verbunden');
        } catch {
          setLastSyncMessage('Cloud lokal gepuffert');
        } finally {
          setSyncBusy(false);
        }
      }
    });
    return () => unsub();
  }, [showToast]);

  // Periodic throttled cloud sync every 30s when signed in
  useEffect(() => {
    if (!authUser) return;
    const id = window.setInterval(() => {
      syncNow(stateRef.current, true);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [authUser, syncNow]);

  const loadLeaderboardData = useCallback(async (sortMode: LeaderboardSort) => {
    setLeaderboardLoading(true);
    try {
      const rows = await fetchLeaderboard(sortMode);
      setLeaderboard(rows);
    } catch {
      setLeaderboard([]);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  // Load leaderboard when entering Menu drawer
  useEffect(() => {
    if (activeDrawer === 'menu') {
      loadLeaderboardData(leaderboardSort);
    }
  }, [activeDrawer, leaderboardSort, loadLeaderboardData]);

  // Receive batched simulation ticks from the 60fps Canvas
  const handleSimBatch = useCallback((delta: SimDelta) => {
    setGameState((prev) => {
      const nextLevel = delta.advanceLevel ? prev.totalLevel + 1 : prev.totalLevel;
      const nextHighest = Math.max(prev.highestLevel, nextLevel);
      const nextRunHighest = Math.max(prev.runHighestLevel ?? prev.totalLevel, nextLevel);
      const currentDps = computeDerivedStats(prev).totalDps;
      return {
        ...prev,
        credits: prev.credits + delta.credits,
        runCredits: prev.runCredits + delta.credits,
        lifetimeCredits: prev.lifetimeCredits + delta.credits,
        quantumCrystals: prev.quantumCrystals + delta.crystals,
        runAsteroidsCleared: (prev.runAsteroidsCleared ?? 0) + (delta.asteroidCleared ? 1 : 0),
        totalLevel: nextLevel,
        highestLevel: nextHighest,
        runHighestLevel: nextRunHighest,
        stats: {
          ...prev.stats,
          totalTaps: prev.stats.totalTaps + delta.taps,
          totalCrits: prev.stats.totalCrits + delta.crits,
          blocksDestroyed: prev.stats.blocksDestroyed + delta.blocksDestroyed,
          goldBlocksDestroyed: prev.stats.goldBlocksDestroyed + delta.goldDestroyed,
          crystalBlocksDestroyed: prev.stats.crystalBlocksDestroyed + delta.crystalDestroyed,
          plasmaExplosions: prev.stats.plasmaExplosions + delta.plasmaExplosions,
          asteroidsCleared: prev.stats.asteroidsCleared + (delta.asteroidCleared ? 1 : 0),
          bossesCleared: prev.stats.bossesCleared + (delta.bossCleared ? 1 : 0),
          droneCreditsEarned: prev.stats.droneCreditsEarned + delta.droneCredits,
          highestHit: Math.max(prev.stats.highestHit, delta.highestHit),
          peakDps: Math.max(prev.stats.peakDps, currentDps),
        },
      };
    });
  }, []);

  // === Handlers ===
  const handleBuyModule = (id: ShipModuleId, count: number, cost: number) => {
    if (count <= 0) return;
    setGameState((prev) => {
      if (prev.credits < cost) return prev;
      orbitalAudio.playUpgrade();
      return {
        ...prev,
        credits: prev.credits - cost,
        shipModules: { ...prev.shipModules, [id]: (prev.shipModules[id] ?? 0) + count },
        stats: { ...prev.stats, upgradesBought: prev.stats.upgradesBought + count },
      };
    });
    setUpgradePulseKey((k) => k + 1);
  };

  const handleBuyWeapon = (id: WeaponId, count: number, cost: number) => {
    if (count <= 0) return;
    setGameState((prev) => {
      if (prev.credits < cost) return prev;
      orbitalAudio.playUpgrade();
      return {
        ...prev,
        credits: prev.credits - cost,
        weapons: { ...prev.weapons, [id]: (prev.weapons[id] ?? 0) + count },
        stats: { ...prev.stats, upgradesBought: prev.stats.upgradesBought + count },
      };
    });
    setUpgradePulseKey((k) => k + 1);
  };

  const handleSelectOrBuyShip = (id: ShipClassId) => {
    setGameState((prev) => {
      if (prev.ownedShips.includes(id)) {
        orbitalAudio.playUpgrade();
        return { ...prev, activeShip: id };
      }
      const def = SHIP_CLASSES.find((s) => s.id === id);
      if (!def) return prev;
      const cost = getDiscountedCost(prev, def.unlockCost);
      if (prev.credits < cost) return prev;
      orbitalAudio.playLevelClear();
      showToast(`${def.name} ausgerüstet`);
      return {
        ...prev,
        credits: prev.credits - cost,
        ownedShips: [...prev.ownedShips, id],
        activeShip: id,
        stats: { ...prev.stats, upgradesBought: prev.stats.upgradesBought + 1 },
      };
    });
    setUpgradePulseKey((k) => k + 1);
  };

  const handleBuyDrone = (id: DroneId, count: number, cost: number) => {
    if (count <= 0) return;
    setGameState((prev) => {
      if (prev.credits < cost) return prev;
      orbitalAudio.playUpgrade();
      return {
        ...prev,
        credits: prev.credits - cost,
        drones: { ...prev.drones, [id]: (prev.drones[id] ?? 0) + count },
        stats: { ...prev.stats, upgradesBought: prev.stats.upgradesBought + count },
      };
    });
    setUpgradePulseKey((k) => k + 1);
  };

  const handleUpgradeSkill = (nodeId: string) => {
    setGameState((prev) => {
      const def = SKILL_NODES.find((n) => n.id === nodeId);
      if (!def || !isSkillUnlocked(prev, nodeId)) return prev;
      const rank = prev.skillNodes[nodeId] ?? 0;
      if (rank >= def.maxRank) return prev;
      const cost = getSkillCost(nodeId, rank);
      if (prev.quantumCores < cost) return prev;
      orbitalAudio.playUpgrade();
      return {
        ...prev,
        quantumCores: prev.quantumCores - cost,
        skillNodes: { ...prev.skillNodes, [nodeId]: rank + 1 },
      };
    });
  };

  const handleRespecSkills = () => {
    setGameState((prev) => {
      const refund = totalSpentSkillCores(prev);
      if (refund <= 0) return prev;
      orbitalAudio.playUpgrade();
      showToast(`${formatNumber(refund, 0)} Quantenkerne erstattet`);
      return {
        ...prev,
        quantumCores: prev.quantumCores + refund,
        skillNodes: {},
      };
    });
  };

  const handleExecutePrestige = () => {
    const runHighest = Math.max(stateRef.current.runHighestLevel ?? stateRef.current.totalLevel, stateRef.current.totalLevel);
    if (runHighest < PRESTIGE_MIN_LEVEL) {
      showToast(`Prestige erst ab Level ${PRESTIGE_MIN_LEVEL} verfügbar`);
      return;
    }
    let syncedState: GameState | null = null;
    setGameState((prev) => {
      const prevRunHighest = Math.max(prev.runHighestLevel ?? prev.totalLevel, prev.totalLevel);
      if (prevRunHighest < PRESTIGE_MIN_LEVEL) return prev;
      const d = computeDerivedStats(prev);
      const gainedCores = d.nextPrestigeCores;
      if (gainedCores <= 0) return prev;

      const starterCredits = getStarterCreditsFromSkills(prev);

      // Strict Prestige reset: ONLY Quantum Cores & purchased Skill-Tree upgrades remain forever!
      const next: GameState = {
        ...prev,
        credits: starterCredits,
        runCredits: starterCredits,
        quantumCrystals: 0,
        quantumCores: prev.quantumCores + gainedCores,
        totalQuantumCoresEarned: prev.totalQuantumCoresEarned + gainedCores,
        totalLevel: 1,
        runHighestLevel: 1,
        autoAdvance: true,
        prestigeCount: prev.prestigeCount + 1,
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
        relics: {
          permDamage: 0,
          permCredits: 0,
          offlineCap: 0,
          critMaster: 0,
        },
        ownedCosmetics: ['standard'],
        activeCosmetic: 'standard',
        activeBuffs: {
          overdriveUntil: 0,
          goldRushUntil: 0,
          rapidFireUntil: 0,
        },
      };
      syncedState = next;
      saveLocalState(next);
      return next;
    });

    setProgressResetKey((k) => k + 1);
    orbitalAudio.playPrestige();
    showToast('Prestige abgeschlossen!');
    if (syncedState && authUser) {
      syncNow(syncedState, true);
    }
  };

  const handleClaimQuest = (quest: QuestDef) => {
    setGameState((prev) => {
      const isDaily = quest.kind === 'daily';
      if (isDaily && prev.claimedDailyQuests.includes(quest.id)) return prev;
      if (!isDaily && prev.claimedMilestones.includes(quest.id)) return prev;
      orbitalAudio.playLevelClear();
      showToast(`Belohnung abgeholt: +${quest.crystalReward} Kristalle`);
      return {
        ...prev,
        credits: prev.credits + quest.creditReward,
        lifetimeCredits: prev.lifetimeCredits + quest.creditReward,
        quantumCrystals: prev.quantumCrystals + quest.crystalReward,
        quantumCores: prev.quantumCores + (quest.coreReward ?? 0),
        totalQuantumCoresEarned: prev.totalQuantumCoresEarned + (quest.coreReward ?? 0),
        claimedDailyQuests: isDaily
          ? [...prev.claimedDailyQuests, quest.id]
          : prev.claimedDailyQuests,
        claimedMilestones: !isDaily
          ? [...prev.claimedMilestones, quest.id]
          : prev.claimedMilestones,
      };
    });
  };

  const handleBuyShopItem = (item: ShopItemDef) => {
    setGameState((prev) => {
      const isCrystals = item.currency === 'crystals';
      const balance = isCrystals ? prev.quantumCrystals : prev.credits;
      if (balance < item.cost) return prev;

      const d = computeDerivedStats(prev);
      let next: GameState = {
        ...prev,
        quantumCrystals: isCrystals ? prev.quantumCrystals - item.cost : prev.quantumCrystals,
        credits: !isCrystals ? prev.credits - item.cost : prev.credits,
      };

      const now = Date.now();
      if (item.buffKey && item.buffDurationSec) {
        const ms = item.buffDurationSec * 1000;
        if (item.buffKey === 'overdrive') {
          next.activeBuffs = {
            ...next.activeBuffs,
            overdriveUntil: Math.max(now, next.activeBuffs.overdriveUntil) + ms,
          };
        } else if (item.buffKey === 'goldRush') {
          next.activeBuffs = {
            ...next.activeBuffs,
            goldRushUntil: Math.max(now, next.activeBuffs.goldRushUntil) + ms,
          };
        } else if (item.buffKey === 'rapidFire') {
          next.activeBuffs = {
            ...next.activeBuffs,
            rapidFireUntil: Math.max(now, next.activeBuffs.rapidFireUntil) + ms,
          };
        }
        showToast(`${item.name} aktiviert`);
      } else if (item.warpSeconds) {
        const galaxy = Math.floor((Math.max(1, prev.totalLevel) - 1) / 10) + 1;
        const avgMetHp = Math.max(100, 100 * Math.pow(1.58, prev.totalLevel - 1) * (1 + (galaxy - 1) * 0.45));
        const avgMetReward = Math.max(10, 12 * Math.pow(1.36, prev.totalLevel - 1) * (1 + (galaxy - 1) * 0.14) * d.creditMultiplier * 1.3);
        const estMeteors = Math.max(1, (d.totalDps * item.warpSeconds * 0.65) / avgMetHp);
        const earned = Math.round(estMeteors * avgMetReward);
        next.credits += earned;
        next.runCredits += earned;
        next.lifetimeCredits += earned;
        next.runMiningSeconds = (next.runMiningSeconds ?? 0) + Math.round(item.warpSeconds * 0.45);
        next.runAsteroidsCleared = (next.runAsteroidsCleared ?? 0) + Math.max(1, Math.floor(estMeteors));
        showToast(`Zeit-Sprung: +${formatNumber(earned)} Credits`);
      } else if (item.relicKey) {
        next.relics = { ...next.relics, [item.relicKey]: (next.relics[item.relicKey] ?? 0) + 1 };
        showToast(`${item.name} verbessert`);
      } else if (item.cosmeticId) {
        if (!next.ownedCosmetics.includes(item.cosmeticId)) {
          next.ownedCosmetics = [...next.ownedCosmetics, item.cosmeticId];
        }
        next.activeCosmetic = item.cosmeticId;
        showToast(`${item.name} ausgerüstet`);
      }

      orbitalAudio.playUpgrade();
      saveLocalState(next);
      return next;
    });
  };

  const handleEquipCosmetic = (id: CosmeticId) => {
    setGameState((prev) => {
      if (!prev.ownedCosmetics.includes(id)) return prev;
      orbitalAudio.playUpgrade();
      return { ...prev, activeCosmetic: id };
    });
  };

  const handleClaimOffline = (doubled: boolean) => {
    if (!offlineReport) return;
    setGameState((prev) => {
      const mult = doubled ? 2 : 1;
      const cost = doubled ? 15 : 0;
      if (prev.quantumCrystals < cost) return prev;
      const earned = offlineReport.creditsEarned * mult;
      const crystals = offlineReport.crystalsEarned * mult;
      const nextLevel = prev.totalLevel + offlineReport.levelsGained;
      return {
        ...prev,
        credits: prev.credits + earned,
        runCredits: prev.runCredits + earned,
        lifetimeCredits: prev.lifetimeCredits + earned,
        quantumCrystals: prev.quantumCrystals - cost + crystals,
        totalLevel: nextLevel,
        highestLevel: Math.max(prev.highestLevel, nextLevel),
        runMiningSeconds: (prev.runMiningSeconds ?? 0) + Math.round(offlineReport.cappedSeconds * 0.45),
        runAsteroidsCleared: (prev.runAsteroidsCleared ?? 0) + Math.max(1, offlineReport.levelsGained),
        stats: {
          ...prev.stats,
          blocksDestroyed: prev.stats.blocksDestroyed + offlineReport.blocksCleared,
          offlineCreditsEarned: prev.stats.offlineCreditsEarned + earned,
          offlineSecondsEarned: prev.stats.offlineSecondsEarned + offlineReport.cappedSeconds,
        },
        lastSavedAt: Date.now(),
      };
    });
    setOfflineReport(null);
    orbitalAudio.playLevelClear();
    showToast(doubled ? '2× Offline-Ertrag abgeholt' : 'Offline-Ertrag abgeholt');
  };

  // === Cheat Menu Handlers ===
  const handleCheatGrantCurrency = (type: 'credits' | 'crystals' | 'cores', amount: number) => {
    if (amount <= 0) return;
    setGameState((prev) => ({
      ...prev,
      cheatUsed: true,
      credits: type === 'credits' ? prev.credits + amount : prev.credits,
      runCredits: type === 'credits' ? prev.runCredits + amount : prev.runCredits,
      lifetimeCredits: type === 'credits' ? prev.lifetimeCredits + amount : prev.lifetimeCredits,
      quantumCrystals: type === 'crystals' ? prev.quantumCrystals + amount : prev.quantumCrystals,
      quantumCores: type === 'cores' ? prev.quantumCores + amount : prev.quantumCores,
      totalQuantumCoresEarned:
        type === 'cores' ? prev.totalQuantumCoresEarned + amount : prev.totalQuantumCoresEarned,
    }));
    orbitalAudio.playUpgrade();
    showToast(`Cheat: +${formatNumber(amount)} ${type === 'credits' ? 'Credits' : type === 'crystals' ? 'Kristalle' : 'Kerne'}`);
  };

  const handleCheatJumpLevel = (targetLevel: number) => {
    setGameState((prev) => ({
      ...prev,
      cheatUsed: true,
      totalLevel: targetLevel,
      highestLevel: Math.max(prev.highestLevel, targetLevel),
      runHighestLevel: Math.max(prev.runHighestLevel ?? prev.totalLevel, targetLevel),
    }));
    setProgressResetKey((k) => k + 1);
    showToast(`Level ${targetLevel} geladen`);
  };

  const handleCheatSetRank = (rank: number) => {
    const safeRank = Math.max(1, Math.min(10_000, Math.floor(rank)));
    const rankDef = getPrestigeRankDef(safeRank);
    setGameState((prev) => ({
      ...prev,
      cheatUsed: true,
      prestigeRank: safeRank,
      lifetimeCredits: Math.max(prev.lifetimeCredits, rankDef.minLifetimeCredits),
    }));
    showToast(`Prestige-Rang ${safeRank}: ${rankDef.title}`);
  };

  const handleCheatUnlockShips = () => {
    setGameState((prev) => ({
      ...prev,
      cheatUsed: true,
      ownedShips: SHIP_CLASSES.map((s) => s.id),
      activeShip: 'titan',
    }));
    setUpgradePulseKey((k) => k + 1);
    showToast('Alle 8 Schiffe freigeschaltet');
  };

  const handleCheatBuffs = () => {
    const until = Date.now() + 3600_000;
    setGameState((prev) => ({
      ...prev,
      cheatUsed: true,
      activeBuffs: {
        overdriveUntil: until,
        goldRushUntil: until,
        rapidFireUntil: until,
      },
    }));
    showToast('Alle Overdrive-Boosts (1 Std.) aktiv');
  };

  const handleCheatTimeWarp = (seconds: number) => {
    setGameState((prev) => {
      const d = computeDerivedStats(prev);
      const galaxy = Math.floor((Math.max(1, prev.totalLevel) - 1) / 10) + 1;
      const avgMetHp = Math.max(100, 100 * Math.pow(1.58, prev.totalLevel - 1) * (1 + (galaxy - 1) * 0.45));
      const avgMetReward = Math.max(10, 12 * Math.pow(1.36, prev.totalLevel - 1) * (1 + (galaxy - 1) * 0.14) * d.creditMultiplier * 1.3);
      const estMeteors = Math.max(1, (d.totalDps * seconds * 0.7) / avgMetHp);
      const earned = Math.round(estMeteors * avgMetReward);
      showToast(`Zeit-Sprung: +${formatNumber(earned)} Credits`);
      return {
        ...prev,
        cheatUsed: true,
        credits: prev.credits + earned,
        runCredits: prev.runCredits + earned,
        lifetimeCredits: prev.lifetimeCredits + earned,
        runMiningSeconds: (prev.runMiningSeconds ?? 0) + Math.round(seconds * 0.5),
      };
    });
  };

  const handleResetGame = () => {
    const fresh = createInitialState();
    setGameState(fresh);
    saveLocalState(fresh);
    setProgressResetKey((k) => k + 1);
    showToast('Spielstand zurückgesetzt');
  };

  // Compute claimable quests badge count
  const claimableQuestsCount = useMemo(() => {
    let count = 0;
    for (const q of DAILY_QUESTS) {
      if (gameState.claimedDailyQuests.includes(q.id)) continue;
      let val = 0;
      if (q.metric === 'blocksDestroyed') val = gameState.stats.blocksDestroyed - gameState.dailyStartStats.blocksDestroyed;
      if (q.metric === 'totalTaps') val = gameState.stats.totalTaps - gameState.dailyStartStats.totalTaps;
      if (q.metric === 'plasmaExplosions') val = gameState.stats.plasmaExplosions - gameState.dailyStartStats.plasmaExplosions;
      if (q.metric === 'goldBlocksDestroyed') val = gameState.stats.goldBlocksDestroyed - gameState.dailyStartStats.goldBlocksDestroyed;
      if (q.metric === 'asteroidsCleared') val = gameState.stats.asteroidsCleared - gameState.dailyStartStats.asteroidsCleared;
      if (q.metric === 'upgradesBought') val = gameState.stats.upgradesBought - gameState.dailyStartStats.upgradesBought;
      if (val >= q.target) count++;
    }
    for (const q of MILESTONE_QUESTS) {
      if (gameState.claimedMilestones.includes(q.id)) continue;
      const val =
        q.metric === 'totalLevel'
          ? gameState.highestLevel
          : q.metric === 'prestigeCount'
          ? gameState.prestigeCount
          : q.metric === 'prestigeRank'
          ? gameState.prestigeRank
          : Number(gameState.stats[q.metric] ?? 0);
      if (val >= q.target) count++;
    }
    return count;
  }, [gameState]);

  const runHighestLevel = Math.max(gameState.runHighestLevel ?? gameState.totalLevel, gameState.totalLevel);

  const canPrestige = useMemo(() => {
    return runHighestLevel >= PRESTIGE_MIN_LEVEL && derived.nextPrestigeCores >= 2;
  }, [runHighestLevel, derived.nextPrestigeCores]);

  const handleOpenDrawer = (id: Exclude<DrawerId, null>) => {
    setActiveDrawer((prev) => (prev === id ? null : id));
  };

  const openCloudAccount = () => {
    setHubInitialSubTab('leaderboard');
    setActiveDrawer('menu');
  };

  const unlockedSkillsCount = useMemo(
    () => SKILL_NODES.filter((n) => (gameState.skillNodes[n.id] ?? 0) > 0).length,
    [gameState.skillNodes],
  );

  const drawerMeta = useMemo(() => {
    switch (activeDrawer) {
      case 'upgrades':
        return { title: 'Raumschiff & Waffen', subtitle: `Flotte: ${formatNumber(derived.totalDps)} DPS`, accent: '#F59E0B' };
      case 'drones':
        return { title: 'Drohnen-Flotte', subtitle: `Drohnen-Kraft: ${formatNumber(derived.droneDps)} DPS`, accent: '#38BDF8' };
      case 'skills':
        return { title: 'Skills', subtitle: `${unlockedSkillsCount}/${SKILL_NODES.length} freigeschaltet · ${formatNumber(gameState.quantumCores, 0)} K`, accent: '#10B981' };
      case 'prestige':
        return {
          title: 'Prestige',
          subtitle:
            runHighestLevel < PRESTIGE_MIN_LEVEL
              ? `Ab Level ${PRESTIGE_MIN_LEVEL} verfügbar (${runHighestLevel}/${PRESTIGE_MIN_LEVEL})`
              : `+${formatNumber(derived.nextPrestigeCores, 0)} Quantenkerne bereit`,
          accent: '#FBBF24',
        };
      case 'quests':
        return { title: 'Events & Quests', subtitle: derived.activeEvent.name, accent: '#F97316' };
      case 'menu':
        return { title: 'Shop & Rangliste', subtitle: `${formatNumber(gameState.quantumCrystals, 0)} Kristalle`, accent: '#CBD5E1' };
      default:
        return null;
    }
  }, [activeDrawer, derived.totalDps, derived.droneDps, derived.nextPrestigeCores, derived.activeEvent.name, unlockedSkillsCount, gameState.quantumCores, gameState.quantumCrystals, runHighestLevel]);

  const renderDrawerBody = () => {
    if (activeDrawer === 'upgrades') {
      return (
        <ShipFleetPanel
          gameState={gameState}
          derived={derived}
          initialSubTab="weapons"
          onBuyModule={handleBuyModule}
          onBuyWeapon={handleBuyWeapon}
          onSelectOrBuyShip={handleSelectOrBuyShip}
          onBuyDrone={handleBuyDrone}
        />
      );
    }
    if (activeDrawer === 'drones') {
      return (
        <ShipFleetPanel
          gameState={gameState}
          derived={derived}
          initialSubTab="drones"
          onBuyModule={handleBuyModule}
          onBuyWeapon={handleBuyWeapon}
          onSelectOrBuyShip={handleSelectOrBuyShip}
          onBuyDrone={handleBuyDrone}
        />
      );
    }
    if (activeDrawer === 'skills') {
      return (
        <RadialSkillTree
          gameState={gameState}
          onUpgradeSkill={handleUpgradeSkill}
          onRespecSkills={handleRespecSkills}
        />
      );
    }
    if (activeDrawer === 'prestige') {
      return (
        <SkillPrestigePanel
          gameState={gameState}
          derived={derived}
          onOpenSkills={() => setActiveDrawer('skills')}
          onExecutePrestige={() => {
            handleExecutePrestige();
            setActiveDrawer(null);
          }}
        />
      );
    }
    if (activeDrawer === 'quests') {
      return (
        <QuestsEventsPanel
          gameState={gameState}
          derived={derived}
          onClaimQuest={handleClaimQuest}
        />
      );
    }
    if (activeDrawer === 'menu') {
      return (
        <HubPanel
          gameState={gameState}
          derived={derived}
          initialSubTab={hubInitialSubTab}
          isSignedIn={!!authUser}
          userEmail={authUser?.email ?? null}
          currentUid={authUser?.uid ?? null}
          syncBusy={syncBusy}
          lastSyncMessage={lastSyncMessage}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          leaderboardSort={leaderboardSort}
          onChangeLeaderboardSort={setLeaderboardSort}
          onRefreshLeaderboard={() => loadLeaderboardData(leaderboardSort)}
          onBuyShopItem={handleBuyShopItem}
          onEquipCosmetic={handleEquipCosmetic}
          onUpdateCallsign={(name) => {
            const clean = name.trim().slice(0, 24);
            if (clean.length < 2) {
              showToast('Mindestens 2 Zeichen erforderlich');
              return;
            }
            setGameState((prev) => ({ ...prev, callsign: clean }));
            showToast('Rufzeichen gespeichert');
          }}
          onLogin={async () => {
            try {
              await loginWithGoogle();
              showToast('Erfolgreich angemeldet');
            } catch {
              showToast('Anmeldung abgebrochen');
            }
          }}
          onLogout={async () => {
            await logoutGoogle();
            setLastSyncMessage(null);
            showToast('Abgemeldet');
          }}
          onManualSync={() => syncNow(stateRef.current, false)}
        />
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#090C10] text-[#E8EEF5] select-none">
      {/* 100% Full-Screen Living Space Diorama */}
      <AsteroidCanvas
        gameState={gameState}
        derived={derived}
        onSimBatch={handleSimBatch}
        onLiveHUDUpdate={setLiveHUD}
        progressResetKey={progressResetKey}
        upgradePulseKey={upgradePulseKey}
      />

      {/* Minimal Floating Egg Inc.–Style HUD & 5-Button Dock */}
      <EggIncHUD
        gameState={gameState}
        derived={derived}
        liveHUD={liveHUD}
        activeDrawer={activeDrawer}
        claimableQuestsCount={claimableQuestsCount}
        canPrestige={canPrestige}
        isSignedIn={!!authUser}
        syncBusy={syncBusy}
        onLogoTap={handleLogoTap}
        onOpenDrawer={handleOpenDrawer}
        onOpenCloud={openCloudAccount}
        onToggleMute={() => {
          const nextMuted = !gameState.soundMuted;
          if (!nextMuted) {
            orbitalAudio.setMuted(false);
            orbitalAudio.playUiTick();
          }
          setGameState((p) => ({ ...p, soundMuted: nextMuted }));
        }}
        onToggleMusic={() => {
          const nextMusicMuted = !gameState.musicMuted;
          if (!gameState.soundMuted) {
            orbitalAudio.playUiTick();
          }
          setGameState((p) => ({ ...p, musicMuted: nextMusicMuted }));
        }}
      />

      {/* Closable Centered Pop-Up Modal */}
      <GameDrawer
        open={activeDrawer !== null && drawerMeta !== null}
        title={drawerMeta?.title ?? ''}
        subtitle={drawerMeta?.subtitle}
        accentHex={drawerMeta?.accent}
        onClose={() => setActiveDrawer(null)}
      >
        <Suspense
          fallback={
            <div className="py-12 flex items-center justify-center text-xs text-[#94A3B8]">
              Lädt…
            </div>
          }
        >
          {renderDrawerBody()}
        </Suspense>
      </GameDrawer>

      {/* Offline Status Banner */}
      <OfflineBanner />

      {/* Welcome Back Offline Report */}
      {offlineReport && (
        <Suspense fallback={null}>
          <OfflineModal
            report={offlineReport}
            crystals={gameState.quantumCrystals}
            onClaim={handleClaimOffline}
          />
        </Suspense>
      )}

      {/* Secret Cheat Menu (7 quick logo taps or Ctrl+Shift+C) */}
      {cheatOpen && (
        <Suspense fallback={null}>
          <CheatMenuModal
            gameState={gameState}
            onClose={() => setCheatOpen(false)}
            onGrantCurrency={handleCheatGrantCurrency}
            onJumpLevel={handleCheatJumpLevel}
            onSetPrestigeRank={handleCheatSetRank}
            onUnlockAllShips={handleCheatUnlockShips}
            onTriggerAllBuffs={handleCheatBuffs}
            onToggleExcludeBoard={() =>
              setGameState((prev) => ({
                ...prev,
                excludeCheatsFromBoard: !prev.excludeCheatsFromBoard,
              }))
            }
            onTimeWarp={handleCheatTimeWarp}
            onResetGame={handleResetGame}
          />
        </Suspense>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1C242F] border border-amber-500/60 text-[#E8EEF5] text-xs font-medium shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
