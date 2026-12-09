import React from 'react';
import { Home, Moon, CheckSquare, ShoppingBasket, Menu } from 'lucide-react';
import type { TabKey } from '../../types/homebase';

interface BottomNavProps {
  visibleTabs: TabKey[];
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}

const TAB_META: Record<TabKey, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  home: { label: 'Home', icon: Home },
  quiet: { label: 'Quiet', icon: Moon },
  tasks: { label: 'Tasks', icon: CheckSquare },
  groceries: { label: 'Groceries', icon: ShoppingBasket },
  more: { label: 'More', icon: Menu },
};

export function BottomNav({ visibleTabs, activeTab, onSelectTab, badges = {} }: BottomNavProps) {
  if (visibleTabs.length <= 1) return null;

  return (
    <nav
      aria-label="Primary house navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#151917]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800/90 pb-safe"
    >
      <div
        className="max-w-3xl mx-auto h-16 grid items-center px-2"
        style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))` }}
      >
        {visibleTabs.map((tab) => {
          const { label, icon: Icon } = TAB_META[tab];
          const isActive = activeTab === tab;
          const badgeCount = badges[tab] ?? 0;

          return (
            <button
              key={tab}
              type="button"
              onClick={() => onSelectTab(tab)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors relative whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-[#2B5B4E] dark:text-[#75C4AD] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="w-[21px] h-[21px]" />
                {badgeCount > 0 ? (
                  <span
                    className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center leading-none"
                    aria-label={`${badgeCount} items needing attention`}
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
              </div>
              <span className="text-[11px] tracking-tight leading-none mt-0.5">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
