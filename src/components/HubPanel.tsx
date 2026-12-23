import React, { useEffect, useState } from 'react';
import { BarChart3, Check, Cloud, LogOut, RefreshCw, ShoppingBag, Trophy } from 'lucide-react';
import { COSMETIC_THEMES, SHOP_ITEMS } from '../game/catalog';
import { formatCountdown, formatDuration, formatInt, formatNumber } from '../game/format';
import {
  CosmeticId,
  DerivedStats,
  GameState,
  HubSubTab,
  LeaderboardEntry,
  LeaderboardSort,
  ShopItemDef,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface HubPanelProps {
  gameState: GameState;
  derived: DerivedStats;
  initialSubTab?: HubSubTab;
  isSignedIn: boolean;
  userEmail: string | null;
  currentUid: string | null;
  syncBusy: boolean;
  lastSyncMessage: string | null;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardSort: LeaderboardSort;
  onChangeLeaderboardSort: (sort: LeaderboardSort) => void;
  onRefreshLeaderboard: () => void;
  onBuyShopItem: (item: ShopItemDef) => void;
  onEquipCosmetic: (id: CosmeticId) => void;
  onUpdateCallsign: (name: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  onManualSync: () => void;
}

export const HubPanel: React.FC<HubPanelProps> = ({
  gameState,
  derived,
  initialSubTab = 'shop',
  isSignedIn,
  userEmail,
  currentUid,
  syncBusy,
  lastSyncMessage,
  leaderboard,
  leaderboardLoading,
  leaderboardSort,
  onChangeLeaderboardSort,
  onRefreshLeaderboard,
  onBuyShopItem,
  onEquipCosmetic,
  onUpdateCallsign,
  onLogin,
  onLogout,
  onManualSync,
}) => {
  const [subTab, setSubTab] = useState<HubSubTab>(initialSubTab);
  const [callsignDraft, setCallsignDraft] = useState(gameState.callsign);
  const [nowTs, setNowTs] = useState(Date.now());

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setCallsignDraft(gameState.callsign);
  }, [gameState.callsign]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const totalDps = Math.max(1, derived.totalDps);
  const shipShare = Math.round((derived.shipDps / totalDps) * 100);
  const droneShare = 100 - shipShare;

  const buffRemaining = (until: number) => (until > nowTs ? formatCountdown(until - nowTs) : null);

  return (
    <div className="space-y-4">
      {/* Clean iOS Segmented Sub-navigation */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-[#10151C] rounded-2xl border border-white/10">
        {([
          { id: 'shop', label: 'Shop', icon: ShoppingBag },
          { id: 'stats', label: 'Statistiken', icon: BarChart3 },
          { id: 'leaderboard', label: 'Rangliste', icon: Trophy },
        ] as { id: HubSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]).map(
          (t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`flex-1 min-h-[38px] px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  subTab === t.id ? 'bg-[#1C242F] text-amber-400' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          },
        )}
      </div>

      {/* === SHOP === */}
      {subTab === 'shop' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#151B23] border border-[#252F3D]">
            <div>
              <div className="text-xs text-[#94A3B8]">Verfügbare Spielwährungen</div>
              <div className="mt-1 flex items-center gap-3 font-mono-nums text-sm font-bold">
                <span className="text-sky-400">{formatNumber(gameState.quantumCrystals, 0)} Kristalle</span>
                <span className="text-[#64748B]">·</span>
                <span className="text-amber-400">{formatNumber(gameState.credits)} Credits</span>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <div className="text-xs text-[#94A3B8]">
            Alle Shop-Angebote nutzen ausschließlich im Spiel verdiente Währungen (kein Echtgeld).
          </div>

          {/* Boosts & Time Warps */}
          {(['boost', 'warp', 'relic'] as const).map((cat) => {
            const title =
              cat === 'boost'
                ? 'Overdrive-Boosts'
                : cat === 'warp'
                ? 'Zeit-Sprünge'
                : 'Permanente Relikte';
            const items = SHOP_ITEMS.filter((i) => i.category === cat);
            return (
              <section key={cat} className="rounded-xl border border-[#252F3D] bg-[#151B23] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#252F3D]">
                  <h3 className="font-display text-lg font-bold tracking-wide text-[#E8EEF5]">
                    {title}
                  </h3>
                </div>
                <div className="divide-y divide-[#252F3D]">
                  {items.map((item) => {
                    const balance =
                      item.currency === 'crystals' ? gameState.quantumCrystals : gameState.credits;
                    const canAfford = balance >= item.cost;
                    const relicLevel = item.relicKey ? gameState.relics[item.relicKey] : 0;
                    const buffLeft =
                      item.buffKey === 'overdrive'
                        ? buffRemaining(gameState.activeBuffs.overdriveUntil)
                        : item.buffKey === 'goldRush'
                        ? buffRemaining(gameState.activeBuffs.goldRushUntil)
                        : item.buffKey === 'rapidFire'
                        ? buffRemaining(gameState.activeBuffs.rapidFireUntil)
                        : null;

                    return (
                      <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-[#E8EEF5] truncate">
                              {item.name}
                            </span>
                            {item.relicKey && (
                              <span className="font-mono-nums text-xs text-emerald-400">
                                St. {relicLevel}
                              </span>
                            )}
                            {buffLeft && (
                              <span className="font-mono-nums text-[11px] text-orange-400">
                                {buffLeft}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#94A3B8] leading-snug">{item.description}</p>
                        </div>

                        <button
                          disabled={!canAfford}
                          onClick={() => onBuyShopItem(item)}
                          className={`shrink-0 min-h-[44px] min-w-[92px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            canAfford
                              ? item.currency === 'crystals'
                                ? 'bg-sky-500 text-[#090C10] hover:bg-sky-400'
                                : 'bg-amber-500 text-[#090C10] hover:bg-amber-400'
                              : 'bg-[#10151C] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          <div>Kaufen</div>
                          <div className="font-mono-nums text-[11px] mt-0.5">
                            {formatNumber(item.cost, 0)} {item.currency === 'crystals' ? 'Kr.' : 'Cr.'}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Cosmetics */}
          <section className="rounded-xl border border-[#252F3D] bg-[#151B23] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#252F3D]">
              <h3 className="font-display text-lg font-bold tracking-wide text-[#E8EEF5]">
                Laser- & Schiffs-Optiken
              </h3>
            </div>
            <div className="divide-y divide-[#252F3D]">
              {COSMETIC_THEMES.map((theme) => {
                const owned = gameState.ownedCosmetics.includes(theme.id);
                const equipped = gameState.activeCosmetic === theme.id;
                const shopDef = SHOP_ITEMS.find((i) => i.cosmeticId === theme.id);
                const canAfford = shopDef
                  ? (shopDef.currency === 'crystals'
                      ? gameState.quantumCrystals
                      : gameState.credits) >= shopDef.cost
                  : true;

                return (
                  <div key={theme.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg border border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${theme.beamColor}, ${theme.explosionColor})`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#E8EEF5] truncate">
                          {theme.name}
                        </div>
                        <div className="text-xs text-[#94A3B8] truncate">{theme.description}</div>
                      </div>
                    </div>

                    {owned ? (
                      <button
                        onClick={() => onEquipCosmetic(theme.id)}
                        className={`shrink-0 min-h-[40px] min-w-[92px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          equipped
                            ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                            : 'bg-[#10151C] border border-[#364458] text-[#E8EEF5] hover:border-amber-500'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Aktiv
                          </>
                        ) : (
                          'Wählen'
                        )}
                      </button>
                    ) : (
                      shopDef && (
                        <button
                          disabled={!canAfford}
                          onClick={() => onBuyShopItem(shopDef)}
                          className={`shrink-0 min-h-[40px] min-w-[92px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            canAfford
                              ? 'bg-amber-500 text-[#090C10] hover:bg-amber-400'
                              : 'bg-[#10151C] border border-[#252F3D] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          <div className="font-mono-nums">
                            {formatNumber(shopDef.cost, 0)} {shopDef.currency === 'crystals' ? 'Kr.' : 'Cr.'}
                          </div>
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* === STATISTICS === */}
      {subTab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#151B23] border border-[#252F3D]">
              <div className="text-xs text-[#94A3B8]">Lebenszeit-Credits</div>
              <div className="font-mono-nums text-xl font-bold text-amber-400 mt-1">
                {formatNumber(gameState.lifetimeCredits)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#151B23] border border-[#252F3D]">
              <div className="text-xs text-[#94A3B8]">Höchstes Level</div>
              <div className="font-mono-nums text-xl font-bold text-[#E8EEF5] mt-1">
                Level {gameState.highestLevel}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#151B23] border border-[#252F3D]">
              <div className="text-xs text-[#94A3B8]">Spitzen-DPS</div>
              <div className="font-mono-nums text-xl font-bold text-sky-400 mt-1">
                {formatNumber(Math.max(gameState.stats.peakDps, derived.totalDps))}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#151B23] border border-[#252F3D]">
              <div className="text-xs text-[#94A3B8]">Skill-Tree-Bonus</div>
              <div className="font-mono-nums text-xl font-bold text-emerald-400 mt-1">
                ×{formatNumber(derived.prestigeMultiplier)}
              </div>
            </div>
          </div>

          {/* DPS Distribution Bar */}
          <div className="p-4 rounded-xl bg-[#151B23] border border-[#252F3D]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-[#E8EEF5]">Schadens-Aufteilung</span>
              <span className="font-mono-nums text-[#94A3B8]">
                Schiff {shipShare}% · Drohnen {droneShare}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-[#090C10] overflow-hidden flex">
              <div className="h-full bg-amber-500 transition-[width] duration-300" style={{ width: `${shipShare}%` }} />
              <div className="h-full bg-sky-400 transition-[width] duration-300" style={{ width: `${droneShare}%` }} />
            </div>
          </div>

          {/* Detailed Telemetry List */}
          <div className="rounded-xl border border-[#252F3D] bg-[#151B23] divide-y divide-[#252F3D] text-sm">
            {[
              ['Durchgeführte Prestiges', formatInt(gameState.prestigeCount)],
              ['Abgebaute Gesteins-Teile', formatInt(gameState.stats.blocksDestroyed)],
              ['Meteoriten komplett zerlegt', formatInt(gameState.stats.asteroidsCleared)],
              ['Besiegte Boss-Meteoriten', formatInt(gameState.stats.bossesCleared)],
              ['Mörser-Detonationen', formatInt(gameState.stats.plasmaExplosions)],
              ['Gold-Meteoriten-Stücke', formatInt(gameState.stats.goldBlocksDestroyed)],
              ['Kristall-Kern-Stücke', formatInt(gameState.stats.crystalBlocksDestroyed)],
              ['Manuelle Fokus-Tipps', formatInt(gameState.stats.totalTaps)],
              ['Kritische Tipp-Treffer', formatInt(gameState.stats.totalCrits)],
              ['Stärkster Einzeltreffer', formatNumber(gameState.stats.highestHit)],
              ['Gekaufte Upgrades', formatInt(gameState.stats.upgradesBought)],
              ['Drohnen-Credits verdient', formatNumber(gameState.stats.droneCreditsEarned)],
              ['Offline-Erträge', `${formatNumber(gameState.stats.offlineCreditsEarned)} (${formatDuration(gameState.stats.offlineSecondsEarned)})`],
              ['Offline-Puffer-Kapazität', `${derived.offlineCapHours.toFixed(1).replace('.', ',')} Std.`],
              ['Aktive Spielzeit', formatDuration(gameState.stats.playTimeSeconds)],
            ].map(([label, val]) => (
              <div key={label} className="px-4 py-2.5 flex items-center justify-between gap-4">
                <span className="text-[#94A3B8] text-xs">{label}</span>
                <span className="font-mono-nums text-xs font-semibold text-[#E8EEF5] text-right">
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === CLOUD & LEADERBOARD === */}
      {subTab === 'leaderboard' && (
        <div className="space-y-4">
          {/* Cloud Account Card */}
          <div className="rounded-xl border border-[#252F3D] bg-[#151B23] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Cloud className={`w-4 h-4 ${isSignedIn ? 'text-emerald-400' : 'text-[#64748B]'}`} />
                  <h3 className="font-display text-lg font-bold tracking-wide text-[#E8EEF5]">
                    Cloud-Speicher & Profil
                  </h3>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1 truncate">
                  {isSignedIn
                    ? `Verbunden als ${userEmail ?? 'Google-Konto'}`
                    : 'Melde dich an, um Spielstand & Rangliste geräteübergreifend zu synchronisieren.'}
                </p>
              </div>
              {isSignedIn ? (
                <button
                  onClick={onLogout}
                  className="min-h-[38px] px-3 rounded-lg border border-[#364458] bg-[#10151C] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Abmelden
                </button>
              ) : (
                <button
                  onClick={onLogin}
                  className="min-h-[42px] px-4 rounded-lg bg-amber-500 text-[#090C10] text-xs font-semibold hover:bg-amber-400 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Mit Google anmelden
                </button>
              )}
            </div>

            {/* Callsign Editor */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={24}
                value={callsignDraft}
                onChange={(e) => setCallsignDraft(e.target.value)}
                placeholder="Dein Rufzeichen"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#090C10] border border-[#252F3D] text-sm text-[#E8EEF5] focus:outline-none focus:border-amber-500"
              />
              <button
                onClick={() => onUpdateCallsign(callsignDraft)}
                className="min-h-[40px] px-3.5 rounded-lg border border-[#364458] bg-[#1C242F] text-xs font-medium text-[#E8EEF5] hover:border-amber-500 cursor-pointer whitespace-nowrap"
              >
                Speichern
              </button>
            </div>

            {isSignedIn && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#94A3B8]">
                  {lastSyncMessage ?? 'Automatische Synchronisation alle 30 Sek.'}
                  {gameState.cheatUsed && gameState.excludeCheatsFromBoard && (
                    <span className="text-amber-400"> · Cheat-Run lokal (Rangliste pausiert)</span>
                  )}
                </span>
                <button
                  disabled={syncBusy}
                  onClick={onManualSync}
                  className="flex items-center gap-1.5 min-h-[34px] px-3 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                  Synchronisieren
                </button>
              </div>
            )}
          </div>

          {/* Sort Mode Selector */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-[#10151C] rounded-lg border border-[#252F3D] overflow-x-auto no-scrollbar">
              {([
                { id: 'highestLevel', label: 'Level' },
                { id: 'lifetimeCredits', label: 'Credits' },
                { id: 'peakDps', label: 'DPS' },
              ] as { id: LeaderboardSort; label: string }[]).map((s) => (
                <button
                  key={s.id}
                  onClick={() => onChangeLeaderboardSort(s.id)}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                    leaderboardSort === s.id
                      ? 'bg-amber-500 text-[#090C10]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              onClick={onRefreshLeaderboard}
              className="flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-[#252F3D] bg-[#151B23] text-xs text-[#CBD5E1] hover:border-[#364458] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
              Aktualisieren
            </button>
          </div>

          {/* Leaderboard Table */}
          <div className="rounded-xl border border-[#252F3D] bg-[#151B23] overflow-hidden">
            {leaderboardLoading ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">
                Lade Online-Rangliste...
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">
                Noch keine Einträge vorhanden. Melde dich an und synchronisiere deinen Spielstand, um Platz 1 zu sichern.
              </div>
            ) : (
              <div className="divide-y divide-[#252F3D]">
                {leaderboard.map((entry, index) => {
                  const isMe = currentUid && entry.uid === currentUid;
                  const metricValue =
                    leaderboardSort === 'highestLevel'
                      ? `Lvl ${entry.highestLevel}`
                      : leaderboardSort === 'lifetimeCredits'
                      ? formatNumber(entry.lifetimeCredits)
                      : `${formatNumber(entry.peakDps)} DPS`;
                  return (
                    <div
                      key={entry.uid}
                      className={`px-4 py-3 flex items-center justify-between gap-3 ${
                        isMe ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`font-mono-nums text-sm font-bold w-7 shrink-0 ${
                            index === 0
                              ? 'text-amber-400'
                              : index === 1
                              ? 'text-slate-200'
                              : index === 2
                              ? 'text-orange-400'
                              : 'text-[#64748B]'
                          }`}
                        >
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#E8EEF5] truncate">
                            {entry.callsign} {isMe && <span className="text-amber-400 text-xs">(Du)</span>}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] truncate">
                            {entry.activeShipName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono-nums shrink-0">
                        <div className="text-sm font-bold text-amber-400">{metricValue}</div>
                        <div className="text-[10px] text-[#64748B]">
                          {formatInt(entry.asteroidsCleared)} Ast.
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
