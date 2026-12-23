import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getPrestigeRankDef, SHIP_CLASSES } from '../game/catalog';
import { normalizeState } from '../game/engine';
import { GameState, LeaderboardEntry, LeaderboardSort } from '../game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Bitte Firebase-Konfiguration oder Verbindung prüfen.');
      return false;
    }
    return true;
  }
}

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle(): Promise<User | null> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function logoutGoogle(): Promise<void> {
  await signOut(auth);
}

function clampFinite(val: number, min = 0, max = 1e35): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sanitizeCallsign(input: string): string {
  const cleaned = input.replace(/[^\p{L}\p{N}\s\-_.]/gu, '').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Kommandant';
}

export async function saveCloudState(state: GameState): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `players/${uid}/save/current`;

  const safeCallsign = sanitizeCallsign(state.callsign);

  // Compact nested state object (strictly typed numbers/booleans/short arrays, no base64 blobs)
  const payload = {
    uid,
    callsign: safeCallsign,
    credits: clampFinite(state.credits),
    lifetimeCredits: clampFinite(state.lifetimeCredits),
    runCredits: clampFinite(state.runCredits),
    quantumCrystals: clampFinite(Math.floor(state.quantumCrystals)),
    quantumCores: clampFinite(Math.floor(state.quantumCores)),
    totalQuantumCoresEarned: clampFinite(Math.floor(state.totalQuantumCoresEarned)),
    totalLevel: clampFinite(Math.floor(state.totalLevel), 1, 100000),
    highestLevel: clampFinite(Math.floor(state.highestLevel), 1, 100000),
    prestigeRank: clampFinite(Math.floor(state.prestigeRank), 1, 25),
    prestigeCount: clampFinite(Math.floor(state.prestigeCount), 0, 100000),
    autoAdvance: Boolean(state.autoAdvance),
    cheatUsed: Boolean(state.cheatUsed),
    excludeCheatsFromBoard: Boolean(state.excludeCheatsFromBoard),
    stateJson: {
      shipModules: state.shipModules,
      weapons: state.weapons,
      ownedShips: state.ownedShips.slice(0, 10),
      activeShip: state.activeShip,
      drones: state.drones,
      skillNodes: state.skillNodes,
      ownedCosmetics: state.ownedCosmetics.slice(0, 10),
      activeCosmetic: state.activeCosmetic,
      relics: state.relics,
      activeBuffs: state.activeBuffs,
      dailyResetKey: state.dailyResetKey.slice(0, 12),
      dailyStartStats: state.dailyStartStats,
      claimedDailyQuests: state.claimedDailyQuests.slice(0, 20),
      claimedMilestones: state.claimedMilestones.slice(0, 30),
      runHighestLevel: clampFinite(Math.floor(state.runHighestLevel ?? state.totalLevel), 1, 100000),
      runMiningSeconds: clampFinite(state.runMiningSeconds ?? 0),
      runAsteroidsCleared: clampFinite(Math.floor(state.runAsteroidsCleared ?? 0), 0, 1e9),
      stats: state.stats,
      soundMuted: Boolean(state.soundMuted),
      musicMuted: Boolean(state.musicMuted),
    },
    lastSavedAt: Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'players', uid, 'save', 'current'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudState(): Promise<GameState | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const path = `players/${uid}/save/current`;
  try {
    const snap = await getDoc(doc(db, 'players', uid, 'save', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const nested = (data.stateJson && typeof data.stateJson === 'object' ? data.stateJson : {}) as Partial<GameState>;
    return normalizeState({
      ...nested,
      callsign: typeof data.callsign === 'string' ? data.callsign : 'Kommandant',
      credits: Number(data.credits ?? 0),
      lifetimeCredits: Number(data.lifetimeCredits ?? 0),
      runCredits: Number(data.runCredits ?? 0),
      quantumCrystals: Number(data.quantumCrystals ?? 0),
      quantumCores: Number(data.quantumCores ?? 0),
      totalQuantumCoresEarned: Number(data.totalQuantumCoresEarned ?? 0),
      totalLevel: Number(data.totalLevel ?? 1),
      highestLevel: Number(data.highestLevel ?? 1),
      prestigeRank: Number(data.prestigeRank ?? 1),
      prestigeCount: Number(data.prestigeCount ?? 0),
      autoAdvance: Boolean(data.autoAdvance ?? true),
      cheatUsed: Boolean(data.cheatUsed ?? false),
      excludeCheatsFromBoard: Boolean(data.excludeCheatsFromBoard ?? true),
      lastSavedAt: Number(data.lastSavedAt ?? Date.now()),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function publishLeaderboardEntry(state: GameState): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  if (state.cheatUsed && state.excludeCheatsFromBoard) return;

  const path = `leaderboard/${uid}`;
  const rankDef = getPrestigeRankDef(state.prestigeRank);
  const shipDef = SHIP_CLASSES.find((s) => s.id === state.activeShip) ?? SHIP_CLASSES[0];

  const payload = {
    uid,
    callsign: sanitizeCallsign(state.callsign),
    prestigeRank: clampFinite(Math.floor(state.prestigeRank), 1, 25),
    prestigeTitle: rankDef.title.slice(0, 48),
    highestLevel: clampFinite(Math.floor(state.highestLevel), 1, 100000),
    lifetimeCredits: clampFinite(state.lifetimeCredits),
    peakDps: clampFinite(state.stats.peakDps),
    asteroidsCleared: clampFinite(Math.floor(state.stats.asteroidsCleared), 0, 1e9),
    activeShipName: shipDef.name.slice(0, 48),
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leaderboard', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboard(sortField: LeaderboardSort = 'highestLevel'): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy(sortField, 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        callsign: String(data.callsign ?? 'Kommandant'),
        prestigeRank: Number(data.prestigeRank ?? 1),
        prestigeTitle: String(data.prestigeTitle ?? 'Schrott-Sammler'),
        highestLevel: Number(data.highestLevel ?? 1),
        lifetimeCredits: Number(data.lifetimeCredits ?? 0),
        peakDps: Number(data.peakDps ?? 0),
        asteroidsCleared: Number(data.asteroidsCleared ?? 0),
        activeShipName: String(data.activeShipName ?? 'MK-I Schürf-Kapsel'),
        isPublic: Boolean(data.isPublic ?? true),
      };
    });
  } catch (error) {
    // Fallback without composite index if Firestore index is still building
    try {
      const qFallback = query(collection(db, path), where('isPublic', '==', true), limit(40));
      const snap = await getDocs(qFallback);
      const entries = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          callsign: String(data.callsign ?? 'Kommandant'),
          prestigeRank: Number(data.prestigeRank ?? 1),
          prestigeTitle: String(data.prestigeTitle ?? 'Schrott-Sammler'),
          highestLevel: Number(data.highestLevel ?? 1),
          lifetimeCredits: Number(data.lifetimeCredits ?? 0),
          peakDps: Number(data.peakDps ?? 0),
          asteroidsCleared: Number(data.asteroidsCleared ?? 0),
          activeShipName: String(data.activeShipName ?? 'MK-I Schürf-Kapsel'),
          isPublic: Boolean(data.isPublic ?? true),
        };
      });
      return entries.sort((a, b) => Number(b[sortField]) - Number(a[sortField])).slice(0, 30);
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}
