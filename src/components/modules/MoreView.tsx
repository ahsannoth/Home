import React, { useState } from 'react';
import {
  MessageSquareWarning,
  Megaphone,
  Settings,
  Users,
  Pin,
  Flag,
  Send,
  Shield,
  Plus,
  RotateCcw,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import type {
  ComplaintCategory,
  ComplaintStatus,
  ComplaintVisibility,
  House,
  Member,
  ModuleKey,
  UserRole,
} from '../../types/homebase';
import {
  canSeeAnonymousAuthor,
  canViewComplaint,
  checkAnonymousRateLimit,
  formatRelativeTime,
} from '../../utils/houseLogic';
import { Card, EmptyState, MemberAvatar, ModalSheet } from '../ui/CommonUI';

interface MoreViewProps {
  house: House;
  currentMember: Member;
  currentRole: UserRole;
  now: number;
  onAddComplaint: (input: {
    title: string;
    description: string;
    category: ComplaintCategory;
    isAnonymous: boolean;
    visibility: ComplaintVisibility;
  }) => boolean;
  onUpdateComplaintStatus: (complaintId: string, status: ComplaintStatus) => void;
  onAddComplaintComment: (complaintId: string, text: string, isAnonymous: boolean) => boolean;
  onReportComplaint: (complaintId: string) => void;
  onReportComplaintComment: (complaintId: string, commentId: string) => void;
  onAddAnnouncement: (input: { title: string; body: string; pinned: boolean }) => void;
  onTogglePinAnnouncement: (id: string) => void;
  onToggleModule: (moduleKey: ModuleKey) => void;
  onUpdateHouseWifiAndRules: (wifiName: string, wifiPassword: string, rules: string[]) => void;
  onAddMember: (name: string, role: 'admin' | 'member') => void;
  onToggleMemberRole: (memberId: string) => void;
  onRegenerateGuestCode: () => void;
  onResetDemoData: () => void;
}

type MoreSection = 'complaints' | 'announcements' | 'settings' | 'members';

const FUTURE_MODULES = [
  { key: 'parking', label: 'Parking & Driveways', note: 'Assign spots and guest passes' },
  { key: 'bins', label: 'Bins & Collection', note: 'Curbside pickup reminders' },
  { key: 'laundry', label: 'Laundry Booking', note: 'Shared machine time slots' },
  { key: 'polls', label: 'House Polls', note: 'Vote on house decisions' },
  { key: 'bookingSync', label: 'Airbnb / Booking Sync', note: 'Auto-import check-in dates' },
  { key: 'books', label: 'Books & Podcasts', note: 'Shared media shelf' },
];

export function MoreView({
  house,
  currentMember,
  currentRole,
  now,
  onAddComplaint,
  onUpdateComplaintStatus,
  onAddComplaintComment,
  onReportComplaint,
  onReportComplaintComment,
  onAddAnnouncement,
  onTogglePinAnnouncement,
  onToggleModule,
  onUpdateHouseWifiAndRules,
  onAddMember,
  onToggleMemberRole,
  onRegenerateGuestCode,
  onResetDemoData,
}: MoreViewProps) {
  const [section, setSection] = useState<MoreSection>(
    house.enabledModules.complaints ? 'complaints' : 'announcements',
  );

  // Complaint modal state
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpCategory, setCmpCategory] = useState<ComplaintCategory>('sleep');
  const [cmpAnon, setCmpAnon] = useState(false);
  const [cmpVisibility, setCmpVisibility] = useState<ComplaintVisibility>('house');

  // Complaint comments
  const [openCmpId, setOpenCmpId] = useState<string | null>(null);
  const [cmpCommentText, setCmpCommentText] = useState('');
  const [cmpCommentAnon, setCmpCommentAnon] = useState(false);

  // Announcement form (admin)
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(true);

  // House Wifi & rules edit
  const [wifiName, setWifiName] = useState(house.wifiName);
  const [wifiPass, setWifiPass] = useState(house.wifiPassword);
  const [rulesText, setRulesText] = useState(house.houseRules.join('\n'));
  const [copiedGuestCode, setCopiedGuestCode] = useState(false);

  // Add member
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'admin' | 'member'>('member');

  const getMemberName = (id: string) => house.members.find((m) => m.id === id)?.name ?? 'Housemate';

  const rateLimit = checkAnonymousRateLimit(
    house.anonymousPostTimestamps[currentMember.id] ?? [],
    now,
  );

  const visibleComplaints = house.complaints.filter((c) =>
    canViewComplaint(c, currentMember.id, currentRole),
  );

  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpTitle.trim() || !cmpDesc.trim()) return;
    const ok = onAddComplaint({
      title: cmpTitle.trim(),
      description: cmpDesc.trim(),
      category: cmpCategory,
      isAnonymous: cmpAnon,
      visibility: cmpVisibility,
    });
    if (ok) {
      setCmpTitle('');
      setCmpDesc('');
      setCmpAnon(false);
      setComplaintOpen(false);
    }
  };

  const handleCmpCommentSubmit = (e: React.FormEvent, complaintId: string) => {
    e.preventDefault();
    if (!cmpCommentText.trim()) return;
    const ok = onAddComplaintComment(complaintId, cmpCommentText.trim(), cmpCommentAnon);
    if (ok) {
      setCmpCommentText('');
      setCmpCommentAnon(false);
    }
  };

  const handleAnnouncementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    onAddAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      pinned: annPinned,
    });
    setAnnTitle('');
    setAnnBody('');
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(house.guestCode);
    } catch {
      // Ignore
    }
    setCopiedGuestCode(true);
    setTimeout(() => setCopiedGuestCode(false), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            More &amp; House Hub
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Complaints, announcements, module toggles, and house members.
          </p>
        </div>
      </div>

      {/* Sub-navigation segmented buttons */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
        {house.enabledModules.complaints ? (
          <button
            type="button"
            onClick={() => setSection('complaints')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'complaints'
                ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <MessageSquareWarning className="w-4 h-4" />
            Complaints ({visibleComplaints.length})
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setSection('announcements')}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            section === 'announcements'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Announcements
        </button>

        <button
          type="button"
          onClick={() => setSection('settings')}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            section === 'settings'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Settings className="w-4 h-4" />
          House Settings
        </button>

        <button
          type="button"
          onClick={() => setSection('members')}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            section === 'members'
              ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Users className="w-4 h-4" />
          Members &amp; Guests
        </button>
      </div>

      {/* SECTION 1: COMPLAINTS & MODERATION */}
      {section === 'complaints' && house.enabledModules.complaints ? (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  House Complaints &amp; Notes
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Share an issue openly or anonymously. Anonymous items remain visible to house Admins to prevent misuse ({rateLimit.remaining} anonymous posts remaining in this 5-min window).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComplaintOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Submit complaint
              </button>
            </div>
          </Card>

          {visibleComplaints.length === 0 ? (
            <EmptyState
              icon={<MessageSquareWarning className="w-5 h-5" />}
              title="No complaints logged"
              description="If something disrupts sleep or shared spaces, raise it here constructively."
            />
          ) : (
            <div className="space-y-4">
              {visibleComplaints.map((cmp) => {
                const showRealAuthor = !cmp.isAnonymous || canSeeAnonymousAuthor(currentRole);
                const authorDisplay = cmp.isAnonymous
                  ? showRealAuthor
                    ? `Anonymous (${getMemberName(cmp.authorId)} · visible to Admins)`
                    : 'Anonymous housemate'
                  : getMemberName(cmp.authorId);

                const isCommentsOpen = openCmpId === cmp.id;
                const alreadyReported = cmp.reportedBy.includes(currentMember.id);

                return (
                  <Card key={cmp.id}>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {authorDisplay}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{cmp.category.replace('_', ' ')}</span>
                          <span aria-hidden="true">·</span>
                          <span>{cmp.visibility === 'admin_only' ? 'Admins only' : 'Whole house'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(cmp.createdAt, now)}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {cmp.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {cmp.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {currentRole === 'admin' ? (
                          <select
                            aria-label={`Status for complaint ${cmp.title}`}
                            value={cmp.status}
                            onChange={(e) =>
                              onUpdateComplaintStatus(cmp.id, e.target.value as ComplaintStatus)
                            }
                            className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-xs font-semibold text-slate-800 dark:text-slate-200"
                          >
                            <option value="open">Open</option>
                            <option value="acknowledged">Acknowledged</option>
                            <option value="resolved">Resolved</option>
                          </select>
                        ) : (
                          <span
                            className={`text-xs font-semibold capitalize ${
                              cmp.status === 'resolved'
                                ? 'text-[#2B5B4E] dark:text-[#75C4AD]'
                                : cmp.status === 'acknowledged'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            Status: {cmp.status}
                          </span>
                        )}

                        {cmp.isAnonymous ? (
                          <button
                            type="button"
                            onClick={() => onReportComplaint(cmp.id)}
                            aria-label={`Report anonymous complaint ${cmp.title}`}
                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
                              alreadyReported
                                ? 'border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600'
                            }`}
                          >
                            <Flag className="w-3.5 h-3.5" />
                            {alreadyReported
                              ? `Reported (${cmp.reportedBy.length})`
                              : cmp.reportedBy.length > 0 && currentRole === 'admin'
                                ? `Flagged (${cmp.reportedBy.length})`
                                : 'Report'}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setOpenCmpId(isCommentsOpen ? null : cmp.id)}
                        aria-expanded={isCommentsOpen}
                        className="min-h-[38px] text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD]"
                      >
                        {isCommentsOpen
                          ? 'Hide discussion'
                          : `Discussion (${cmp.comments.length})`}
                      </button>

                      {isCommentsOpen ? (
                        <div className="mt-3 space-y-2.5">
                          {cmp.comments.map((c) => {
                            const cAuthor = c.isAnonymous
                              ? canSeeAnonymousAuthor(currentRole)
                                ? `Anonymous (${getMemberName(c.authorId)} · Admin view)`
                                : 'Anonymous housemate'
                              : getMemberName(c.authorId);
                            const cReported = c.reportedBy.includes(currentMember.id);
                            return (
                              <div
                                key={c.id}
                                className="rounded-xl bg-slate-50 dark:bg-[#141816] px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    {cAuthor} · {formatRelativeTime(c.createdAt, now)}
                                  </span>
                                  {c.isAnonymous ? (
                                    <button
                                      type="button"
                                      onClick={() => onReportComplaintComment(cmp.id, c.id)}
                                      className="text-xs font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                                    >
                                      {cReported ? 'Reported' : 'Report'}
                                    </button>
                                  ) : null}
                                </div>
                                <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">
                                  {c.text}
                                </p>
                              </div>
                            );
                          })}

                          <form
                            onSubmit={(e) => handleCmpCommentSubmit(e, cmp.id)}
                            className="flex flex-col sm:flex-row gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={cmpCommentText}
                              onChange={(e) => setCmpCommentText(e.target.value)}
                              placeholder="Write a constructive reply..."
                              aria-label="Reply to complaint"
                              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-2">
                              <label className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={cmpCommentAnon}
                                  onChange={(e) => setCmpCommentAnon(e.target.checked)}
                                />
                                Anonymous
                              </label>
                              <button
                                type="submit"
                                className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Reply
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* SECTION 2: ANNOUNCEMENTS */}
      {section === 'announcements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                All Announcements
              </h2>
              {house.announcements.length === 0 ? (
                <EmptyState
                  icon={<Megaphone className="w-5 h-5" />}
                  title="No announcements yet"
                  description="Admins can post pinned notices for members and guests."
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {house.announcements.map((ann) => (
                    <div key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {ann.pinned ? 'Pinned · ' : ''}
                          {getMemberName(ann.authorId)} · {formatRelativeTime(ann.createdAt, now)}
                        </span>
                        {currentRole === 'admin' ? (
                          <button
                            type="button"
                            onClick={() => onTogglePinAnnouncement(ann.id)}
                            className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                          >
                            <Pin className="w-3.5 h-3.5" />
                            {ann.pinned ? 'Unpin' : 'Pin'}
                          </button>
                        ) : null}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                        {ann.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {ann.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Post Announcement
              </h2>
              {currentRole !== 'admin' ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Only house Admins can publish and pin announcements. Switch to Maya (Admin) to test posting.
                </p>
              ) : (
                <form onSubmit={handleAnnouncementSubmit} className="space-y-3">
                  <div>
                    <label
                      htmlFor="ann-title"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Title
                    </label>
                    <input
                      id="ann-title"
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g. Internet router rebooting Sunday 9am"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ann-body"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Message
                    </label>
                    <textarea
                      id="ann-body"
                      rows={3}
                      required
                      value={annBody}
                      onChange={(e) => setAnnBody(e.target.value)}
                      placeholder="Details for members and guests..."
                      className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                    />
                    Pin to top of dashboard
                  </label>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold"
                  >
                    Publish Announcement
                  </button>
                </form>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {/* SECTION 3: HOUSE SETTINGS & MODULE TOGGLES */}
      {section === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-5">
            <Card>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    House Modules
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {currentRole === 'admin'
                      ? 'Toggle modules on or off for this house. Members only see enabled modules.'
                      : 'Only Admins can change which modules are active for this house.'}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(
                  [
                    {
                      key: 'sleepQuiet' as ModuleKey,
                      label: 'Sleep & Quiet',
                      desc: 'Sleeping status, disturbance alerts, quiet hours & planned work',
                    },
                    {
                      key: 'complaints' as ModuleKey,
                      label: 'Complaints & Comments',
                      desc: 'Named or anonymous feedback with rate limiting & reporting',
                    },
                    {
                      key: 'tasks' as ModuleKey,
                      label: 'Chores & Tasks',
                      desc: 'Cooking & cleaning rosters, overdue list, urgent quick alerts',
                    },
                    {
                      key: 'groceries' as ModuleKey,
                      label: 'Groceries & Split',
                      desc: 'Shared shopping checklist, receipt photos & who-owes-who',
                    },
                  ] as const
                ).map((mod) => {
                  const enabled = house.enabledModules[mod.key];
                  return (
                    <div key={mod.key} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {mod.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {mod.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${mod.label} module`}
                        disabled={currentRole !== 'admin'}
                        onClick={() => onToggleModule(mod.key)}
                        className={`min-h-[34px] w-12 rounded-full p-1 transition-colors shrink-0 disabled:opacity-50 ${
                          enabled
                            ? 'bg-[#2B5B4E] dark:bg-[#5BA892]'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                            enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Upcoming Modular Slots (Future Releases)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FUTURE_MODULES.map((f) => (
                    <div
                      key={f.key}
                      className="rounded-xl border border-slate-200/70 dark:border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 opacity-70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {f.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {f.note}
                        </p>
                      </div>
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Wi-Fi &amp; House Rules
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateHouseWifiAndRules(
                    wifiName.trim(),
                    wifiPass.trim(),
                    rulesText
                      .split('\n')
                      .map((r) => r.trim())
                      .filter(Boolean),
                  );
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="settings-wifi-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Wi-Fi network
                    </label>
                    <input
                      id="settings-wifi-name"
                      type="text"
                      disabled={currentRole !== 'admin'}
                      value={wifiName}
                      onChange={(e) => setWifiName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="settings-wifi-pass"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Wi-Fi password
                    </label>
                    <input
                      id="settings-wifi-pass"
                      type="text"
                      disabled={currentRole !== 'admin'}
                      value={wifiPass}
                      onChange={(e) => setWifiPass(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="settings-rules"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    House rules (one per line)
                  </label>
                  <textarea
                    id="settings-rules"
                    rows={4}
                    disabled={currentRole !== 'admin'}
                    value={rulesText}
                    onChange={(e) => setRulesText(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                {currentRole === 'admin' ? (
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold"
                  >
                    Save House Info
                  </button>
                ) : null}
              </form>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Demo Storage
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Data is stored through a swappable repository interface ready for Firebase or Supabase.
              </p>
              <button
                type="button"
                onClick={onResetDemoData}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Demo Data
              </button>
            </Card>
          </div>
        </div>
      ) : null}

      {/* SECTION 4: MEMBERS & GUEST PASS */}
      {section === 'members' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                House Members ({house.members.length})
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {house.members.map((m) => (
                  <div key={m.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar initials={m.initials} bg={m.avatarBg} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {m.name} {m.id === currentMember.id ? '(You)' : ''}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                          {m.role}
                        </p>
                      </div>
                    </div>

                    {currentRole === 'admin' && m.id !== currentMember.id ? (
                      <button
                        type="button"
                        onClick={() => onToggleMemberRole(m.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {m.role === 'admin' ? 'Make Member' : 'Make Admin'}
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Guest Invite Code
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Share this code with Airbnb/short-term guests so they only see Announcements, House Rules, and Wi-Fi.
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-[#141816] p-3.5 flex items-center justify-between gap-3 mb-3">
                <span className="font-mono text-base font-bold tracking-wider text-slate-900 dark:text-slate-100">
                  {house.guestCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#191D1B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  {copiedGuestCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedGuestCode ? 'Copied' : 'Copy'}
                </button>
              </div>
              {currentRole === 'admin' ? (
                <button
                  type="button"
                  onClick={onRegenerateGuestCode}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Generate new code
                </button>
              ) : null}
            </Card>

            {currentRole === 'admin' ? (
              <Card>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Add Member
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newMemberName.trim()) return;
                    onAddMember(newMemberName.trim(), newMemberRole);
                    setNewMemberName('');
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Member name"
                    aria-label="New member name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label="New member role"
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value as 'admin' | 'member')}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold"
                  >
                    Add to House
                  </button>
                </form>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* New Complaint Modal */}
      <ModalSheet
        open={complaintOpen}
        onClose={() => setComplaintOpen(false)}
        title="Submit a Complaint"
        subtitle="Speak up calmly. Anonymous posts hide your name from housemates, while Admins can still see authorship for moderation."
      >
        <form onSubmit={handleComplaintSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="cmp-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Summary
            </label>
            <input
              id="cmp-title"
              type="text"
              required
              value={cmpTitle}
              onChange={(e) => setCmpTitle(e.target.value)}
              placeholder="e.g. Hallway light left on past midnight"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cmp-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="cmp-category"
                value={cmpCategory}
                onChange={(e) => setCmpCategory(e.target.value as ComplaintCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="sleep">Sleep / Quiet</option>
                <option value="chores">Chores</option>
                <option value="noise">Noise</option>
                <option value="shared_space">Shared space</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="cmp-visibility"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Who can see this?
              </label>
              <select
                id="cmp-visibility"
                value={cmpVisibility}
                onChange={(e) => setCmpVisibility(e.target.value as ComplaintVisibility)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="house">Whole house</option>
                <option value="admin_only">Admins only</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cmp-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Details
            </label>
            <textarea
              id="cmp-desc"
              rows={3}
              required
              value={cmpDesc}
              onChange={(e) => setCmpDesc(e.target.value)}
              placeholder="Share what happened and what would help..."
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Post anonymously to housemates
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Admins can always view authorship for safety &amp; anti-bullying moderation.
              </p>
            </div>
            <input
              type="checkbox"
              checked={cmpAnon}
              onChange={(e) => setCmpAnon(e.target.checked)}
              className="w-5 h-5 accent-[#2B5B4E]"
            />
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm transition-colors"
          >
            Submit Complaint
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
