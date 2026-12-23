import React from 'react';
import { Crosshair, Wrench, Award, Target, LayoutGrid } from 'lucide-react';
import { TabId } from '../game/types';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  claimableQuestsCount: number;
  canPrestige: boolean;
}

const ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'mine', label: 'Mine', icon: Crosshair },
  { id: 'ship', label: 'Upgrade', icon: Wrench },
  { id: 'tech', label: 'Prestige', icon: Award },
  { id: 'quests', label: 'Quests', icon: Target },
  { id: 'hub', label: 'Menü', icon: LayoutGrid },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelect,
  claimableQuestsCount,
  canPrestige,
}) => {
  return (
    <nav className="lg:hidden shrink-0 pb-safe bg-[#0B0F14]/92 backdrop-blur-xl border-t border-white/10 z-40">
      <div className="grid grid-cols-5 h-[62px] max-w-xl mx-auto px-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showQuestBadge = item.id === 'quests' && claimableQuestsCount > 0;
          const showPrestigeBadge = item.id === 'tech' && canPrestige;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors cursor-pointer ${
                active ? 'text-amber-400' : 'text-[#8B98AB] active:text-[#E8EEF5]'
              }`}
            >
              {active && (
                <span className="absolute top-1 w-6 h-0.5 rounded-full bg-amber-400" />
              )}
              <div className="relative mt-0.5">
                <Icon className="w-[21px] h-[21px]" />
                {showQuestBadge && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-[#090C10] text-[10px] font-bold flex items-center justify-center leading-none">
                    {claimableQuestsCount}
                  </span>
                )}
                {showPrestigeBadge && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#0B0F14] animate-pulse" />
                )}
              </div>
              <span className="text-[11px] font-medium tracking-tight mt-1 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
