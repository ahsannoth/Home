import React, { useState } from 'react';
import { Check, Plus, KeyRound } from 'lucide-react';
import type { House } from '../../types/homebase';
import { ModalSheet } from '../ui/CommonUI';

interface HouseSwitcherModalProps {
  open: boolean;
  onClose: () => void;
  houses: House[];
  activeHouseId: string;
  isGuestSession: boolean;
  onSelectHouse: (houseId: string) => void;
  onCreateHouse: (input: { name: string; subtitle: string; houseType: House['houseType'] }) => void;
  onJoinGuestCode: (code: string) => { ok: boolean; error?: string };
}

export function HouseSwitcherModal({
  open,
  onClose,
  houses,
  activeHouseId,
  isGuestSession,
  onSelectHouse,
  onCreateHouse,
  onJoinGuestCode,
}: HouseSwitcherModalProps) {
  const [mode, setMode] = useState<'list' | 'create' | 'guest'>('list');
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newType, setNewType] = useState<House['houseType']>('flatmates');
  const [guestCode, setGuestCode] = useState('');
  const [guestError, setGuestError] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateHouse({
      name: newName.trim(),
      subtitle: newSubtitle.trim() || 'Shared home',
      houseType: newType,
    });
    setNewName('');
    setNewSubtitle('');
    setMode('list');
    onClose();
  };

  const handleJoinGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onJoinGuestCode(guestCode.trim());
    if (!res.ok) {
      setGuestError(res.error || 'Invite code not recognized.');
      return;
    }
    setGuestError('');
    setGuestCode('');
    setMode('list');
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Your Houses"
      subtitle="Switch between shared homes, start a new one, or enter a guest pass code."
    >
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 mb-4">
        <button
          type="button"
          onClick={() => setMode('list')}
          className={`flex-1 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            mode === 'list'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Switch House
        </button>
        <button
          type="button"
          onClick={() => setMode('create')}
          className={`flex-1 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            mode === 'create'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          New House
        </button>
        <button
          type="button"
          onClick={() => {
            setGuestError('');
            setMode('guest');
          }}
          className={`flex-1 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            mode === 'guest'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Guest Code
        </button>
      </div>

      {mode === 'list' ? (
        <div className="space-y-2.5">
          {houses.map((house) => {
            const isActive = house.id === activeHouseId && !isGuestSession;
            return (
              <button
                key={house.id}
                type="button"
                onClick={() => {
                  onSelectHouse(house.id);
                  onClose();
                }}
                className={`w-full min-h-[58px] p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                  isActive
                    ? 'border-[#2B5B4E] bg-[#2B5B4E]/5 dark:border-[#5BA892] dark:bg-[#5BA892]/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {house.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {house.subtitle} · {house.members.length} members · Guest code {house.guestCode}
                  </div>
                </div>
                {isActive ? (
                  <Check className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD] shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : mode === 'create' ? (
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label
              htmlFor="new-house-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              House name
            </label>
            <input
              id="new-house-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Oakridge Loft"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="new-house-subtitle"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Short note
            </label>
            <input
              id="new-house-subtitle"
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="e.g. 3 flatmates · 2nd floor"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="new-house-type"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Household type
            </label>
            <select
              id="new-house-type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as House['houseType'])}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="flatmates">Flatmates / Shared apartment</option>
              <option value="family">Family home</option>
              <option value="host">Guest house / Host</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:hover:bg-[#49957F] text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create House
          </button>
        </form>
      ) : (
        <form onSubmit={handleJoinGuest} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Guests see only announcements, house rules, and Wi-Fi details. Try{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
              MAPLE-742
            </span>{' '}
            or{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
              WILLOW-19
            </span>
            .
          </p>
          <div>
            <label
              htmlFor="guest-code-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Guest pass code
            </label>
            <input
              id="guest-code-input"
              type="text"
              required
              value={guestCode}
              onChange={(e) => {
                setGuestCode(e.target.value);
                setGuestError('');
              }}
              placeholder="e.g. MAPLE-742"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm uppercase text-slate-900 dark:text-slate-100"
            />
            {guestError ? (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">{guestError}</p>
            ) : null}
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:hover:bg-[#49957F] text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            Enter as Guest
          </button>
        </form>
      )}
    </ModalSheet>
  );
}
