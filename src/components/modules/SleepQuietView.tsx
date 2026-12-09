import React, { useState } from 'react';
import {
  Moon,
  Sun,
  BellRing,
  Clock,
  Wrench,
  Plus,
  Check,
  Trash2,
} from 'lucide-react';
import type { House, Member, UserRole } from '../../types/homebase';
import {
  computeEffectiveSleepStatus,
  formatClockTime,
  formatRelativeTime,
  getRemainingSleepMinutes,
  toDateKey,
} from '../../utils/houseLogic';
import { Card, EmptyState, MemberAvatar, ModalSheet } from '../ui/CommonUI';

interface SleepQuietViewProps {
  house: House;
  currentMember: Member;
  currentRole: UserRole;
  now: number;
  onToggleSleep: () => void;
  onUpdateAutoAwakeHours: (hours: number) => void;
  onSendDisturbance: (reason: string, note: string) => void;
  onAcknowledgeDisturbance: (alertId: string) => void;
  onUpdateQuietHours: (enabled: boolean, start: string, end: string) => void;
  onAddPlannedWork: (work: { title: string; date: string; timeRange: string; details: string }) => void;
  onDeletePlannedWork: (id: string) => void;
}

const DISTURBANCE_REASONS = ['Noise', 'Bright light', 'Music / TV', 'Kitchen / Doors', 'Other'];

export function SleepQuietView({
  house,
  currentMember,
  currentRole,
  now,
  onToggleSleep,
  onUpdateAutoAwakeHours,
  onSendDisturbance,
  onAcknowledgeDisturbance,
  onUpdateQuietHours,
  onAddPlannedWork,
  onDeletePlannedWork,
}: SleepQuietViewProps) {
  const [disturbModalOpen, setDisturbModalOpen] = useState(false);
  const [reason, setReason] = useState('Noise');
  const [disturbNote, setDisturbNote] = useState('');

  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [workTitle, setWorkTitle] = useState('');
  const [workDate, setWorkDate] = useState(toDateKey());
  const [workTimeRange, setWorkTimeRange] = useState('9:00 AM – 11:00 AM');
  const [workDetails, setWorkDetails] = useState('');

  const [quietEnabled, setQuietEnabled] = useState(house.quietHours.enabled);
  const [quietStart, setQuietStart] = useState(house.quietHours.start);
  const [quietEnd, setQuietEnd] = useState(house.quietHours.end);

  const isCurrentSleeping = computeEffectiveSleepStatus(currentMember, now) === 'sleeping';
  const remainingMin = getRemainingSleepMinutes(currentMember, now);

  const sleepingRoster = house.members.filter(
    (m) => computeEffectiveSleepStatus(m, now) === 'sleeping',
  );
  const awakeRoster = house.members.filter(
    (m) => computeEffectiveSleepStatus(m, now) === 'awake',
  );

  const handleSubmitDisturbance = (e: React.FormEvent) => {
    e.preventDefault();
    onSendDisturbance(reason, disturbNote.trim());
    setDisturbNote('');
    setDisturbModalOpen(false);
  };

  const handleSubmitWork = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workTitle.trim()) return;
    onAddPlannedWork({
      title: workTitle.trim(),
      date: workDate || toDateKey(),
      timeRange: workTimeRange.trim() || 'All day',
      details: workDetails.trim(),
    });
    setWorkTitle('');
    setWorkDetails('');
    setWorkModalOpen(false);
  };

  const handleSaveQuietHours = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateQuietHours(quietEnabled, quietStart, quietEnd);
  };

  const getMemberName = (id: string) => house.members.find((m) => m.id === id)?.name ?? 'Housemate';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Sleep &amp; Quiet
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Opt-in sleep status and gentle alerts for {house.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDisturbModalOpen(true)}
          className="min-h-[48px] px-5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <BellRing className="w-4 h-4" />
          I&apos;m being disturbed
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: My sleep control & house roster */}
        <div className="lg:col-span-7 space-y-5">
          {/* One-tap Personal Sleep Switch */}
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Your Sleep Status
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {isCurrentSleeping
                    ? `Sleeping since ${currentMember.sleepStartedAt ? formatClockTime(currentMember.sleepStartedAt) : 'now'} · reverts in ${Math.floor(remainingMin / 60)}h ${remainingMin % 60}m`
                    : 'Currently marked as Awake. Tap to let housemates know when you turn in.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleSleep}
                className={`min-h-[48px] px-5 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  isCurrentSleeping
                    ? 'bg-amber-100 text-amber-950 hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-100'
                    : 'bg-[#2B5B4E] text-white hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950'
                }`}
              >
                {isCurrentSleeping ? (
                  <>
                    <Sun className="w-4 h-4" />
                    Set Awake
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4" />
                    Set Sleeping
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="auto-awake-hours"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Auto-revert to Awake after
              </label>
              <select
                id="auto-awake-hours"
                value={currentMember.autoAwakeHours}
                onChange={(e) => onUpdateAutoAwakeHours(Number(e.target.value))}
                className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value={6}>6 hours</option>
                <option value={8}>8 hours (default)</option>
                <option value={9}>9 hours</option>
                <option value={10}>10 hours</option>
                <option value={12}>12 hours</option>
              </select>
            </div>
          </Card>

          {/* Sleeping Roster */}
          <Card>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Who&apos;s Sleeping Right Now
            </h2>

            {sleepingRoster.length === 0 ? (
              <EmptyState
                icon={<Sun className="w-5 h-5" />}
                title="No one is marked sleeping"
                description="When someone taps Set Sleeping, you'll see a quiet reminder and the time they went to sleep."
              />
            ) : (
              <div className="space-y-2.5 mb-4">
                {sleepingRoster.map((member) => (
                  <div
                    key={member.id}
                    className="rounded-xl bg-[#F2F5F3] dark:bg-[#222825] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar initials={member.initials} bg={member.avatarBg} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Shh, {member.name} is sleeping.
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          Since {member.sleepStartedAt ? formatClockTime(member.sleepStartedAt) : 'now'}
                        </p>
                      </div>
                    </div>
                    <Moon className="w-4 h-4 text-[#2B5B4E] dark:text-[#75C4AD] shrink-0" />
                  </div>
                ))}
              </div>
            )}

            {awakeRoster.length > 0 ? (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Awake ({awakeRoster.length})
                </p>
                <div className="flex flex-wrap gap-3">
                  {awakeRoster.map((m) => (
                    <div key={m.id} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <MemberAvatar initials={m.initials} bg={m.avatarBg} size="sm" />
                      <span>{m.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          {/* Recent Live Disturbance Alerts */}
          <Card>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Live Disturbance Alerts
            </h2>
            {house.disturbances.length === 0 ? (
              <EmptyState
                icon={<BellRing className="w-5 h-5" />}
                title="All calm right now"
                description="If noise or light is keeping someone awake, tapping “I'm being disturbed” sends an instant nudge to the house."
              />
            ) : (
              <div className="space-y-3">
                {house.disturbances.map((alert) => {
                  const acked = alert.acknowledgedBy.includes(currentMember.id);
                  return (
                    <div
                      key={alert.id}
                      className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-[#262013] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {getMemberName(alert.reporterId)} · {alert.reason}
                        </p>
                        {alert.note ? (
                          <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                            {alert.note}
                          </p>
                        ) : null}
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {formatRelativeTime(alert.createdAt, now)} · {alert.acknowledgedBy.length} acknowledged
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAcknowledgeDisturbance(alert.id)}
                        disabled={acked}
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          acked
                            ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                            : 'bg-white dark:bg-[#191D1B] border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {acked ? 'Acknowledged' : 'Got it, quieting down'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Quiet Hours & Planned Work */}
        <div className="lg:col-span-5 space-y-5">
          {/* House Quiet Hours */}
          <Card>
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[#2B5B4E] dark:text-[#75C4AD]" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                House Quiet Hours
              </h2>
            </div>

            {currentRole === 'admin' ? (
              <form onSubmit={handleSaveQuietHours} className="space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px]">
                  <span className="text-sm text-slate-700 dark:text-slate-300">
                    Enable scheduled quiet hours
                  </span>
                  <input
                    type="checkbox"
                    checked={quietEnabled}
                    onChange={(e) => setQuietEnabled(e.target.checked)}
                    className="w-5 h-5 accent-[#2B5B4E]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="quiet-start"
                      className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Starts at
                    </label>
                    <input
                      id="quiet-start"
                      type="time"
                      value={quietStart}
                      onChange={(e) => setQuietStart(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quiet-end"
                      className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Ends at
                    </label>
                    <input
                      id="quiet-end"
                      type="time"
                      value={quietEnd}
                      onChange={(e) => setQuietEnd(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold transition-colors"
                >
                  Save Quiet Hours
                </button>
              </form>
            ) : (
              <div className="rounded-xl bg-slate-50 dark:bg-[#141816] p-4 text-sm text-slate-700 dark:text-slate-300">
                {house.quietHours.enabled ? (
                  <>
                    Quiet hours run daily from{' '}
                    <span className="font-mono font-semibold">{house.quietHours.start}</span> to{' '}
                    <span className="font-mono font-semibold">{house.quietHours.end}</span>.
                  </>
                ) : (
                  'No fixed quiet hours configured by the house admin.'
                )}
              </div>
            )}
          </Card>

          {/* Planned Work Notices */}
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Planned Work Notices
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Any member can flag repairs, plumbers, or noisy deliveries
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkModalOpen(true)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add work
              </button>
            </div>

            {house.plannedWork.length === 0 ? (
              <EmptyState
                icon={<Wrench className="w-5 h-5" />}
                title="No planned work posted"
                description="Let the house know ahead of time when technicians or repairs are scheduled."
              />
            ) : (
              <div className="space-y-3">
                {house.plannedWork.map((work) => (
                  <div
                    key={work.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {work.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {work.date} · {work.timeRange}
                      </p>
                      {work.details ? (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {work.details}
                        </p>
                      ) : null}
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                        Posted by {getMemberName(work.createdById)}
                      </p>
                    </div>
                    {(work.createdById === currentMember.id || currentRole === 'admin') && (
                      <button
                        type="button"
                        onClick={() => onDeletePlannedWork(work.id)}
                        aria-label={`Remove planned work ${work.title}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Disturbance Alert Modal */}
      <ModalSheet
        open={disturbModalOpen}
        onClose={() => setDisturbModalOpen(false)}
        title="Send a Quiet Alert"
        subtitle="Notifies the whole house immediately so things can settle down calmly."
      >
        <form onSubmit={handleSubmitDisturbance} className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              What&apos;s disturbing you?
            </span>
            <div className="flex flex-wrap gap-2">
              {DISTURBANCE_REASONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium border transition-colors ${
                    reason === item
                      ? 'border-amber-600 bg-amber-50 text-amber-950 dark:bg-amber-900/50 dark:text-amber-100 dark:border-amber-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="disturb-note"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Short optional note
            </label>
            <input
              id="disturb-note"
              type="text"
              maxLength={120}
              value={disturbNote}
              onChange={(e) => setDisturbNote(e.target.value)}
              placeholder="e.g. Hallway light is shining under my door"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm transition-colors"
          >
            Send Live House Alert
          </button>
        </form>
      </ModalSheet>

      {/* Planned Work Modal */}
      <ModalSheet
        open={workModalOpen}
        onClose={() => setWorkModalOpen(false)}
        title="Post Planned Work"
        subtitle="Show upcoming repairs or deliveries on the house dashboard."
      >
        <form onSubmit={handleSubmitWork} className="space-y-4">
          <div>
            <label
              htmlFor="work-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              What&apos;s happening?
            </label>
            <input
              id="work-title"
              type="text"
              required
              value={workTitle}
              onChange={(e) => setWorkTitle(e.target.value)}
              placeholder="e.g. Plumber fixing kitchen tap"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="work-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Date
              </label>
              <input
                id="work-date"
                type="date"
                required
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="work-time"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Time window
              </label>
              <input
                id="work-time"
                type="text"
                value={workTimeRange}
                onChange={(e) => setWorkTimeRange(e.target.value)}
                placeholder="10:00 AM – 12:00 PM"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="work-details"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Details
            </label>
            <textarea
              id="work-details"
              rows={3}
              value={workDetails}
              onChange={(e) => setWorkDetails(e.target.value)}
              placeholder="Any noise, water shutoff, or access notes..."
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm transition-colors"
          >
            Post Work Notice
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
