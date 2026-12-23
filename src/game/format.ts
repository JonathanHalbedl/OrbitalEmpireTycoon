import { BuyMultiplier } from './types';

const SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
  'Ud',
  'Dd',
];

export function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 1000) {
    return sign + (abs < 10 && abs % 1 !== 0 ? abs.toFixed(1) : Math.floor(abs).toString());
  }
  const tier = Math.floor(Math.log10(abs) / 3);
  if (tier >= SUFFIXES.length) {
    return sign + abs.toExponential(2);
  }
  const scaled = abs / Math.pow(10, tier * 3);
  const formatted = scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(decimals);
  return `${sign}${formatted.replace('.', ',')}${SUFFIXES[tier]}`;
}

export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.floor(value).toLocaleString('de-DE');
}

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (d > 0) return `${d}T ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatCountdown(msRemaining: number): string {
  const sec = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMsUntilNextDay(date = new Date()): number {
  const next = new Date(date);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - date.getTime());
}

/**
 * Geometric series cost calculation for buying `count` levels starting at `currentLevel`.
 */
export function calcSeriesCost(
  baseCost: number,
  scale: number,
  currentLevel: number,
  count: number,
): number {
  if (count <= 0) return 0;
  const first = baseCost * Math.pow(scale, currentLevel);
  if (scale === 1) return Math.ceil(first * count);
  return Math.ceil((first * (Math.pow(scale, count) - 1)) / (scale - 1));
}

export function calcBulkPurchase(
  baseCost: number,
  scale: number,
  currentLevel: number,
  currency: number,
  mode: BuyMultiplier,
  maxLevel?: number,
): { count: number; totalCost: number; canAfford: boolean } {
  const remaining = maxLevel !== undefined ? Math.max(0, maxLevel - currentLevel) : 9999;
  if (remaining <= 0) {
    return { count: 0, totalCost: 0, canAfford: false };
  }

  if (mode === 'max') {
    let low = 0;
    let high = Math.min(remaining, 250);
    // Double high quickly if affordable
    while (high < remaining && calcSeriesCost(baseCost, scale, currentLevel, high) <= currency) {
      high = Math.min(remaining, high * 2);
    }
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (calcSeriesCost(baseCost, scale, currentLevel, mid) <= currency) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    if (low === 0) {
      return {
        count: 1,
        totalCost: calcSeriesCost(baseCost, scale, currentLevel, 1),
        canAfford: false,
      };
    }
    return {
      count: low,
      totalCost: calcSeriesCost(baseCost, scale, currentLevel, low),
      canAfford: true,
    };
  }

  const desired = Math.min(mode, remaining);
  const cost = calcSeriesCost(baseCost, scale, currentLevel, desired);
  return {
    count: desired,
    totalCost: cost,
    canAfford: currency >= cost,
  };
}

export function getLevelInfo(totalLevel: number): { galaxy: number; sector: number; isBoss: boolean } {
  const safe = Math.max(1, Math.floor(totalLevel));
  const galaxy = Math.floor((safe - 1) / 10) + 1;
  const sector = ((safe - 1) % 10) + 1;
  const isBoss = sector === 5 || sector === 10;
  return { galaxy, sector, isBoss };
}
