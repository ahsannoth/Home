import React, { useState } from 'react';
import {
  Moon,
  Sun,
  Pin,
  Wrench,
  Wifi,
  AlertTriangle,
  ArrowRight,
  MessageSquare,
  Smile,
  Check,
  Send,
} from 'lucide-react';
import type {
  House,
  Member,
  TabKey,
  UserRole,
} from '../../types/homebase';
import {
  computeEffectiveSleepStatus,
  formatClockTime,
  formatRelativeTime,
  getActiveMood,
  getOverdueTasks,
} from '../../utils/houseLogic';
import { Card, EmptyState, MemberAvatar } from '../ui/CommonUI';

interface HomeDashboardProps {
  house: House;
  currentMember: Member;
  currentRole: UserRole;
  now: number;
  onToggleSleep: () => void;
  onUpdateMood: (emoji: string, text: string) => void;
  onNavigateTab: (tab: TabKey) => void;
  onAddAnnouncementComment: (announcementId: string, text: string, isAnonymous: boolean) => boolean;
  onReportComment: (announcementId: string, commentId: string) => void;
  onClaimTask: (taskId: string) => void;
}

const MOOD_EMOJIS = ['☕', '🌙', '🍳', '🎧', '🌿', '📚', '🏃', '🛋️'];

export function HomeDashboard({
  house,
  currentMember,
  currentRole,
  now,
  onToggleSleep,
  onUpdateMood,
  onNavigateTab,
  onAddAnnouncementComment,
  onReportComment,
  onClaimTask,
}: HomeDashboardProps) {
  const [editingMood, setEditingMood] = useState(false);
  const [moodEmoji, setMoodEmoji] = useState(currentMember.mood?.emoji ?? '☕');
  const [moodText, setMoodText] = useState(currentMember.mood?.text ?? '');
  const [copiedWifi, setCopiedWifi] = useState(false);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [commentAnon, setCommentAnon] = useState(false);

  const sleepingMembers = house.members.filter(
    (m) => computeEffectiveSleepStatus(m, now) === 'sleeping',
  );
  const isCurrentSleeping = computeEffectiveSleepStatus(currentMember, now) === 'sleeping';

  const activeMoods = house.members
    .map((m) => ({ member: m, mood: getActiveMood(m.mood, now) }))
    .filter((entry): entry is { member: Member; mood: NonNullable<Member['mood']> } => entry.mood !== null);

  const overdueTasks = house.enabledModules.tasks ? getOverdueTasks(house.tasks) : [];
  const urgentTasks = house.enabledModules.tasks
    ? house.tasks.filter((t) => t.priority === 'urgent' && t.status !== 'done')
    : [];

  const pinnedAnnouncements = [...house.announcements].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });

  const sortedPlannedWork = [...house.plannedWork].sort((a, b) => a.date.localeCompare(b.date));
  const activeDisturbances = house.disturbances.slice(0, 2);

  const handleSaveMood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moodText.trim()) return;
    onUpdateMood(moodEmoji, moodText.trim());
    setEditingMood(false);
  };

  const handleCopyWifi = async () => {
    try {
      await navigator.clipboard.writeText(house.wifiPassword);
    } catch {
      // Fallback visual confirmation if clipboard blocked
    }
    setCopiedWifi(true);
    setTimeout(() => setCopiedWifi(false), 1800);
  };

  const handleCommentSubmit = (e: React.FormEvent, announcementId: string) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const ok = onAddAnnouncementComment(announcementId, commentText.trim(), commentAnon);
    if (ok) {
      setCommentText('');
      setCommentAnon(false);
    }
  };

  const getMemberName = (id: string) => house.members.find((m) => m.id === id)?.name ?? 'Housemate';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Intro & Primary Home Status */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {house.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Shared home coordination for flatmates, families, and hosts — keep sleep, chores,
            groceries, and house notes calm and clear.
          </p>
        </div>
        {house.enabledModules.sleepQuiet ? (
          <button
            type="button"
            onClick={onToggleSleep}
            className={`min-h-[48px] px-5 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isCurrentSleeping
                ? 'bg-amber-100 text-amber-950 hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-100 dark:hover:bg-amber-900/70'
                : 'bg-[#2B5B4E] text-white hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 dark:hover:bg-[#4B9781]'
            }`}
          >
            {isCurrentSleeping ? (
              <>
                <Sun className="w-4 h-4" />
                I&apos;m awake now
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" />
                I&apos;m going to sleep
              </>
            )}
          </button>
        ) : null}
      </div>

      {/* Live Disturbance / Urgent Alerts Strip */}
      {(activeDisturbances.length > 0 && house.enabledModules.sleepQuiet) || urgentTasks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {house.enabledModules.sleepQuiet &&
            activeDisturbances.map((alert) => (
              <div
                key={alert.id}
                className="rounded-2xl border border-amber-300/90 dark:border-amber-800/80 bg-amber-50/90 dark:bg-[#262013] p-4 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Quiet alert from {getMemberName(alert.reporterId)} · {alert.reason}
                    </p>
                    {alert.note ? (
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                        {alert.note}
                      </p>
                    ) : null}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {formatRelativeTime(alert.createdAt, now)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('quiet')}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-200/60 dark:hover:bg-amber-800/40 whitespace-nowrap shrink-0"
                >
                  Open Quiet
                </button>
              </div>
            ))}

          {urgentTasks.slice(0, 2).map((task) => (
            <div
              key={task.id}
              className="rounded-2xl border border-red-300/90 dark:border-red-900/80 bg-red-50/90 dark:bg-[#2A1717] p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  Urgent reminder · {task.assigneeId ? `Claimed by ${getMemberName(task.assigneeId)}` : 'Needs someone now'}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {task.title}
                </p>
              </div>
              {task.assigneeId !== currentMember.id ? (
                <button
                  type="button"
                  onClick={() => onClaimTask(task.id)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  I&apos;ll do it
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className="min-h-[44px] px-3.5 rounded-xl border border-red-300 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200 whitespace-nowrap shrink-0"
                >
                  View task
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* Main 2-column responsive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: Sleep, Announcements, Planned Work */}
        <div className="lg:col-span-7 space-y-5">
          {/* Sleep & Quiet Status */}
          {house.enabledModules.sleepQuiet ? (
            <Card>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Sleep &amp; Quiet
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {house.quietHours.enabled
                      ? `Quiet hours ${house.quietHours.start} – ${house.quietHours.end}`
                      : 'Quiet hours currently off'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('quiet')}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Manage
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {sleepingMembers.length > 0 ? (
                <div className="space-y-2.5">
                  {sleepingMembers.map((member) => (
                    <div
                      key={member.id}
                      className="rounded-xl bg-[#F2F5F3] dark:bg-[#222825] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar initials={member.initials} bg={member.avatarBg} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Shh, {member.name} is sleeping.
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Asleep since{' '}
                            {member.sleepStartedAt ? formatClockTime(member.sleepStartedAt) : 'earlier'}{' '}
                            · Auto-awake after {member.autoAwakeHours}h
                          </p>
                        </div>
                      </div>
                      <Moon className="w-4 h-4 text-[#2B5B4E] dark:text-[#75C4AD] shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 dark:bg-[#141816] px-4 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  Everyone is awake right now. Tap &ldquo;I&apos;m going to sleep&rdquo; anytime to let the house know.
                </div>
              )}
            </Card>
          ) : null}

          {/* Pinned Announcements */}
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                House Announcements
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('more')}
                className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                All notes
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pinnedAnnouncements.length === 0 ? (
              <EmptyState
                icon={<Pin className="w-5 h-5" />}
                title="No announcements yet"
                description="Admins can pin important house updates, guest notes, or bill reminders here."
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pinnedAnnouncements.slice(0, 3).map((ann) => {
                  const isOpen = openCommentsId === ann.id;
                  return (
                    <article key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                        {ann.pinned ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[#2B5B4E] dark:text-[#75C4AD]">
                            <Pin className="w-3 h-3" /> Pinned
                          </span>
                        ) : null}
                        {ann.pinned ? <span aria-hidden="true">·</span> : null}
                        <span>{getMemberName(ann.authorId)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(ann.createdAt, now)}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {ann.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {ann.body}
                      </p>

                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => setOpenCommentsId(isOpen ? null : ann.id)}
                          aria-expanded={isOpen}
                          className="min-h-[38px] px-2 -ml-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {ann.comments.length} {ann.comments.length === 1 ? 'comment' : 'comments'}
                        </button>
                      </div>

                      {isOpen ? (
                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          {ann.comments.map((c) => {
                            const authorLabel = c.isAnonymous
                              ? currentRole === 'admin'
                                ? `Anonymous (${getMemberName(c.authorId)} · Admin view)`
                                : 'Anonymous housemate'
                              : getMemberName(c.authorId);
                            return (
                              <div
                                key={c.id}
                                className="rounded-xl bg-slate-50 dark:bg-[#141816] px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    {authorLabel} · {formatRelativeTime(c.createdAt, now)}
                                  </span>
                                  {c.isAnonymous ? (
                                    <button
                                      type="button"
                                      onClick={() => onReportComment(ann.id, c.id)}
                                      className="text-xs text-slate-500 hover:text-red-600 dark:hover:text-red-400 font-medium"
                                    >
                                      {c.reportedBy.includes(currentMember.id) ? 'Reported' : 'Report'}
                                    </button>
                                  ) : null}
                                </div>
                                <p className="text-slate-800 dark:text-slate-200 mt-1 text-sm">
                                  {c.text}
                                </p>
                              </div>
                            );
                          })}

                          <form
                            onSubmit={(e) => handleCommentSubmit(e, ann.id)}
                            className="flex flex-col sm:flex-row gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={commentText}
                              onChange={(e) => setCommentText(e.target.value)}
                              placeholder="Add a house comment..."
                              aria-label="Comment on announcement"
                              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-2">
                              <label className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={commentAnon}
                                  onChange={(e) => setCommentAnon(e.target.checked)}
                                  className="rounded"
                                />
                                Anonymous
                              </label>
                              <button
                                type="submit"
                                aria-label="Post announcement comment"
                                className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Post
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Planned Work Notices */}
          {house.enabledModules.sleepQuiet ? (
            <Card>
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Planned Work in the House
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('quiet')}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Add notice
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {sortedPlannedWork.length === 0 ? (
                <EmptyState
                  icon={<Wrench className="w-5 h-5" />}
                  title="No upcoming maintenance"
                  description="Expecting a plumber, electrician, or delivery? Add a notice so everyone knows."
                />
              ) : (
                <div className="space-y-3">
                  {sortedPlannedWork.map((work) => (
                    <div
                      key={work.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-start gap-3"
                    >
                      <Wrench className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-1" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {work.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          {work.date} · {work.timeRange}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {work.details}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : null}
        </div>

        {/* Right column: Mood of the day, Overdue chores snapshot, Wi-Fi & Rules */}
        <div className="lg:col-span-5 space-y-5">
          {/* Mood of the Day (24h auto-expire) */}
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Mood of the Day
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Fades quietly after 24 hours
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMood(!editingMood)}
                className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD] hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {editingMood ? 'Cancel' : 'Set yours'}
              </button>
            </div>

            {editingMood ? (
              <form onSubmit={handleSaveMood} className="mb-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#141816] space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setMoodEmoji(emoji)}
                      aria-label={`Select mood emoji ${emoji}`}
                      className={`min-w-[40px] min-h-[40px] rounded-xl text-lg flex items-center justify-center border transition-colors ${
                        moodEmoji === emoji
                          ? 'border-[#2B5B4E] bg-white dark:bg-[#222825] dark:border-[#75C4AD]'
                          : 'border-transparent hover:bg-white/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={moodText}
                    onChange={(e) => setMoodText(e.target.value)}
                    placeholder="What's your vibe today?"
                    aria-label="Mood of the day text"
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Share
                  </button>
                </div>
              </form>
            ) : null}

            {activeMoods.length === 0 ? (
              <EmptyState
                icon={<Smile className="w-5 h-5" />}
                title="No moods shared today"
                description="Drop a quick emoji and note to let housemates know your schedule or energy."
              />
            ) : (
              <div className="space-y-2.5">
                {activeMoods.map(({ member, mood }) => (
                  <div
                    key={member.id}
                    className="flex items-start gap-3 rounded-xl bg-slate-50/90 dark:bg-[#141816] px-3.5 py-2.5"
                  >
                    <span className="text-xl leading-none mt-0.5" aria-hidden="true">
                      {mood.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {member.name}
                        </span>{' '}
                        · {formatRelativeTime(mood.updatedAt, now)}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                        {mood.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Overdue Chores Quick Summary */}
          {house.enabledModules.tasks ? (
            <Card>
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Overdue Tasks ({overdueTasks.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#2B5B4E] dark:text-[#75C4AD] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Open tasks
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {overdueTasks.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Nothing overdue right now — everything is on track.
                </p>
              ) : (
                <div className="space-y-2">
                  {overdueTasks.slice(0, 3).map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="capitalize font-medium text-amber-700 dark:text-amber-400">
                            {task.priority}
                          </span>{' '}
                          · {task.assigneeId ? getMemberName(task.assigneeId) : 'Unassigned'} · Due{' '}
                          <span className="font-mono">{task.dueDate}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : null}

          {/* Wi-Fi & House Rules Quick Reference */}
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#2B5B4E] dark:text-[#75C4AD]" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Wi-Fi &amp; House Info
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopyWifi}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                {copiedWifi ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2B5B4E] dark:text-[#75C4AD]" />
                    Copied
                  </>
                ) : (
                  'Copy password'
                )}
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#141816] px-3.5 py-2.5 text-xs space-y-1 mb-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Network</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {house.wifiName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Password</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {house.wifiPassword}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Guest code</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {house.guestCode}
                </span>
              </div>
            </div>

            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              House rules
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
              {house.houseRules.slice(0, 3).map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
