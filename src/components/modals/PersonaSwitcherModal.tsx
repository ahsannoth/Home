import React from 'react';
import { Check, Shield, User, KeyRound } from 'lucide-react';
import type { House } from '../../types/homebase';
import { ModalSheet, MemberAvatar } from '../ui/CommonUI';

interface PersonaSwitcherModalProps {
  open: boolean;
  onClose: () => void;
  house: House;
  activeMemberId: string;
  isGuestSession: boolean;
  onSelectMember: (memberId: string) => void;
  onEnterGuestMode: () => void;
}

export function PersonaSwitcherModal({
  open,
  onClose,
  house,
  activeMemberId,
  isGuestSession,
  onSelectMember,
  onEnterGuestMode,
}: PersonaSwitcherModalProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Switch Member or Role"
      subtitle={`Preview how ${house.name} looks for Admins, Members, or Guests.`}
    >
      <div className="space-y-2.5">
        {house.members.map((member) => {
          const selected = !isGuestSession && member.id === activeMemberId;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => {
                onSelectMember(member.id);
                onClose();
              }}
              className={`w-full min-h-[56px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                selected
                  ? 'border-[#2B5B4E] bg-[#2B5B4E]/5 dark:border-[#5BA892] dark:bg-[#5BA892]/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <MemberAvatar initials={member.initials} bg={member.avatarBg} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {member.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    {member.role === 'admin' ? (
                      <>
                        <Shield className="w-3.5 h-3.5 text-[#2B5B4E] dark:text-[#75C4AD]" />
                        <span>Admin · manages modules, moderation & anonymous authors</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3.5 h-3.5" />
                        <span>Member · uses enabled house modules</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              {selected ? (
                <Check className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD] shrink-0" />
              ) : null}
            </button>
          );
        })}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onEnterGuestMode();
              onClose();
            }}
            className={`w-full min-h-[56px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
              isGuestSession
                ? 'border-[#2B5B4E] bg-[#2B5B4E]/5 dark:border-[#5BA892] dark:bg-[#5BA892]/10'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
                <KeyRound className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Guest View (Code {house.guestCode})
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Announcements, house rules & Wi-Fi info only
                </div>
              </div>
            </div>
            {isGuestSession ? (
              <Check className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD] shrink-0" />
            ) : null}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
