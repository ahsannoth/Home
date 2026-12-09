import React from 'react';
import { ChevronDown, Sun, Moon, UserCheck } from 'lucide-react';
import type { House, Member, UserRole } from '../../types/homebase';
import { HomebaseLogo, MemberAvatar } from '../ui/CommonUI';

interface TopBarProps {
  activeHouse: House;
  activeMember: Member | null;
  activeRole: UserRole;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenHouseSwitcher: () => void;
  onOpenPersonaSwitcher: () => void;
}

export function TopBar({
  activeHouse,
  activeMember,
  activeRole,
  theme,
  onToggleTheme,
  onOpenHouseSwitcher,
  onOpenPersonaSwitcher,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-[#151917]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Discreet Homebase mark + House Switcher */}
        <div className="flex items-center gap-2.5 min-w-0">
          <HomebaseLogo className="w-7 h-7 shrink-0" />
          <span className="hidden sm:inline text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Homebase
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={onOpenHouseSwitcher}
            aria-label={`Switch house, current house ${activeHouse.name}`}
            className="min-h-[44px] px-2.5 -ml-1 sm:ml-0 rounded-xl inline-flex items-center gap-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors min-w-0"
          >
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[155px] sm:max-w-[220px]">
              {activeHouse.name}
            </span>
            <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </button>
        </div>

        {/* Right: Theme Toggle & Member/Role Switcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onOpenPersonaSwitcher}
            aria-label={`Switch member or role, currently ${activeRole === 'guest' ? 'Guest' : activeMember?.name ?? 'Member'}`}
            className="min-h-[44px] pl-1.5 pr-2.5 rounded-xl inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {activeRole === 'guest' || !activeMember ? (
              <>
                <span className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200">
                  <UserCheck className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Guest
                </span>
              </>
            ) : (
              <>
                <MemberAvatar initials={activeMember.initials} bg={activeMember.avatarBg} size="sm" />
                <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                  {activeMember.name}
                </span>
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                  · {activeRole === 'admin' ? 'Admin' : 'Member'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
