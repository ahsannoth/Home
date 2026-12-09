import React, { useState } from 'react';
import { Wifi, Pin, ShieldCheck, Check, LogOut } from 'lucide-react';
import type { House } from '../../types/homebase';
import { formatRelativeTime } from '../../utils/houseLogic';
import { Card, EmptyState } from '../ui/CommonUI';

interface GuestViewProps {
  house: House;
  now: number;
  onExitGuestMode: () => void;
}

export function GuestView({ house, now, onExitGuestMode }: GuestViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(house.wifiPassword);
    } catch {
      // Ignore clipboard failures
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const announcements = [...house.announcements].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#2B5B4E] dark:text-[#75C4AD]">
            Guest Pass · {house.guestCode}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            Welcome to {house.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Here are the essentials for your stay: announcements, house rules, and Wi-Fi.
          </p>
        </div>

        <button
          type="button"
          onClick={onExitGuestMode}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Exit Guest View
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Wi-Fi */}
        <Card>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Wifi className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD]" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Wi-Fi Connection
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#2B5B4E] dark:text-[#75C4AD]" /> : null}
              {copied ? 'Copied' : 'Copy password'}
            </button>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#141816] p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Network</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {house.wifiName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Password</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {house.wifiPassword}
              </span>
            </div>
          </div>
        </Card>

        {/* House Rules */}
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              House Rules
            </h2>
          </div>
          {house.houseRules.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No specific rules listed yet — just make yourself at home!
            </p>
          ) : (
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
              {house.houseRules.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Announcements */}
      <Card>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Announcements
        </h2>
        {announcements.length === 0 ? (
          <EmptyState
            icon={<Pin className="w-5 h-5" />}
            title="No announcements posted"
            description="Your host or housemates haven't posted any guest notices yet."
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {announcements.map((ann) => (
              <article key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                  {ann.pinned ? 'Pinned · ' : ''}
                  {formatRelativeTime(ann.createdAt, now)}
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {ann.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {ann.body}
                </p>
              </article>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
