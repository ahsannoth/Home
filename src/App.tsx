import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  ComplaintCategory,
  ComplaintStatus,
  ComplaintVisibility,
  House,
  ModuleKey,
  TabKey,
  TaskCategory,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  ToastMessage,
  UserRole,
} from './types/homebase';
import { homebaseRepository } from './data/localRepository';
import {
  checkAnonymousRateLimit,
  computeEffectiveSleepStatus,
  getOverdueTasks,
  getVisibleTabs,
} from './utils/houseLogic';
import { LoadingSkeleton, ToastContainer } from './components/ui/CommonUI';
import { TopBar } from './components/layout/TopBar';
import { BottomNav } from './components/layout/BottomNav';
import { HouseSwitcherModal } from './components/modals/HouseSwitcherModal';
import { PersonaSwitcherModal } from './components/modals/PersonaSwitcherModal';
import { HomeDashboard } from './components/modules/HomeDashboard';
import { SleepQuietView } from './components/modules/SleepQuietView';
import { TasksView } from './components/modules/TasksView';
import { GroceriesView } from './components/modules/GroceriesView';
import { MoreView } from './components/modules/MoreView';
import { GuestView } from './components/modules/GuestView';

const AVATAR_COLORS = ['#2B5B4E', '#4A6FA5', '#B4654A', '#7C5C8A', '#5C7A67', '#8F6A3A'];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [now, setNow] = useState(() => Date.now());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [houseSwitcherOpen, setHouseSwitcherOpen] = useState(false);
  const [personaSwitcherOpen, setPersonaSwitcherOpen] = useState(false);

  const pushToast = useCallback(
    (title: string, body: string, tone: ToastMessage['tone'] = 'info') => {
      const id = makeId('toast');
      setToasts((prev) => [{ id, title, body, tone, createdAt: Date.now() }, ...prev].slice(0, 3));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  // Initial load from swappable repository
  useEffect(() => {
    let mounted = true;
    homebaseRepository.loadState().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Periodic clock tick so 8h sleep revert and 24h mood expiry update automatically
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const theme = state?.session.theme ?? 'light';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [state?.session.theme]);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void homebaseRepository.saveState(next);
      return next;
    });
  }, []);

  const activeHouse: House | null = useMemo(() => {
    if (!state) return null;
    const targetId =
      state.session.isGuestSession && state.session.guestHouseId
        ? state.session.guestHouseId
        : state.session.activeHouseId;
    return state.houses.find((h) => h.id === targetId) ?? state.houses[0] ?? null;
  }, [state]);

  const activeMember = useMemo(() => {
    if (!state || !activeHouse || state.session.isGuestSession) return null;
    return (
      activeHouse.members.find((m) => m.id === state.session.activeMemberId) ??
      activeHouse.members[0] ??
      null
    );
  }, [state, activeHouse]);

  const activeRole: UserRole = useMemo(() => {
    if (!state || state.session.isGuestSession || !activeMember) return 'guest';
    return activeMember.role;
  }, [state, activeMember]);

  const visibleTabs = useMemo(() => {
    if (!activeHouse) return ['home'] as TabKey[];
    return getVisibleTabs(activeRole, activeHouse.enabledModules);
  }, [activeRole, activeHouse]);

  // Keep activeTab valid when modules are toggled off or switching to Guest
  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab('home');
    }
  }, [visibleTabs, activeTab]);

  const mutateActiveHouse = useCallback(
    (mutator: (house: House) => House) => {
      if (!activeHouse) return;
      updateState((prev) => ({
        ...prev,
        houses: prev.houses.map((h) => (h.id === activeHouse.id ? mutator(h) : h)),
      }));
    },
    [activeHouse, updateState],
  );

  // Handlers
  const handleToggleTheme = () => {
    updateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        theme: prev.session.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const handleSelectHouse = (houseId: string) => {
    updateState((prev) => {
      const target = prev.houses.find((h) => h.id === houseId) ?? prev.houses[0];
      return {
        ...prev,
        session: {
          ...prev.session,
          activeHouseId: target.id,
          activeMemberId: target.members[0]?.id ?? prev.session.activeMemberId,
          isGuestSession: false,
          guestHouseId: null,
        },
      };
    });
    setActiveTab('home');
  };

  const handleCreateHouse = (input: {
    name: string;
    subtitle: string;
    houseType: House['houseType'];
  }) => {
    const houseId = makeId('house');
    const adminId = makeId('m');
    const guestCode = `${input.name.replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'HOME'}-${Math.floor(100 + Math.random() * 899)}`;
    const newHouse: House = {
      id: houseId,
      name: input.name,
      subtitle: input.subtitle,
      houseType: input.houseType,
      guestCode,
      wifiName: 'Homebase_WiFi',
      wifiPassword: 'welcome-home',
      houseRules: ['Keep shared spaces tidy and quiet after 10:30 PM.'],
      quietHours: { enabled: true, start: '22:30', end: '07:00' },
      enabledModules: {
        sleepQuiet: true,
        complaints: true,
        tasks: true,
        groceries: true,
      },
      members: [
        {
          id: adminId,
          name: activeMember?.name ?? 'Maya',
          role: 'admin',
          initials: activeMember?.initials ?? 'MA',
          avatarBg: '#2B5B4E',
          sleepStatus: 'awake',
          sleepStartedAt: null,
          autoAwakeHours: 8,
          mood: null,
        },
      ],
      disturbances: [],
      plannedWork: [],
      complaints: [],
      tasks: [],
      groceries: [],
      announcements: [],
      pantryIngredients: ['pasta', 'eggs', 'garlic'],
      anonymousPostTimestamps: {},
    };

    updateState((prev) => ({
      ...prev,
      houses: [...prev.houses, newHouse],
      session: {
        ...prev.session,
        activeHouseId: houseId,
        activeMemberId: adminId,
        isGuestSession: false,
        guestHouseId: null,
      },
    }));
    pushToast('House created', `${input.name} is ready for members and guests.`, 'success');
  };

  const handleJoinGuestCode = (code: string): { ok: boolean; error?: string } => {
    if (!state) return { ok: false, error: 'Still loading.' };
    const matched = state.houses.find(
      (h) => h.guestCode.toUpperCase() === code.toUpperCase(),
    );
    if (!matched) {
      return { ok: false, error: 'No house matches that guest code.' };
    }
    updateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        isGuestSession: true,
        guestHouseId: matched.id,
      },
    }));
    pushToast('Guest pass active', `Viewing ${matched.name} as a guest.`, 'info');
    return { ok: true };
  };

  const handleSelectMember = (memberId: string) => {
    updateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        isGuestSession: false,
        guestHouseId: null,
        activeMemberId: memberId,
      },
    }));
  };

  const handleEnterGuestMode = () => {
    if (!activeHouse) return;
    updateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        isGuestSession: true,
        guestHouseId: activeHouse.id,
      },
    }));
  };

  const handleExitGuestMode = () => {
    if (!state) return;
    const fallbackHouse = state.houses.find((h) => h.id === state.session.activeHouseId) ?? state.houses[0];
    updateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        isGuestSession: false,
        guestHouseId: null,
        activeHouseId: fallbackHouse.id,
        activeMemberId: fallbackHouse.members[0]?.id ?? prev.session.activeMemberId,
      },
    }));
  };

  // Module 1: Sleep & Quiet handlers
  const handleToggleSleep = () => {
    if (!activeMember) return;
    const currentStatus = computeEffectiveSleepStatus(activeMember, now);
    const nextSleeping = currentStatus !== 'sleeping';
    const currentTs = Date.now();
    setNow(currentTs);

    mutateActiveHouse((house) => ({
      ...house,
      members: house.members.map((m) =>
        m.id === activeMember.id
          ? {
              ...m,
              sleepStatus: nextSleeping ? 'sleeping' : 'awake',
              sleepStartedAt: nextSleeping ? currentTs : null,
            }
          : m,
      ),
    }));

    pushToast(
      nextSleeping ? `Shh, ${activeMember.name} is sleeping` : `${activeMember.name} is awake`,
      nextSleeping
        ? `Auto-reverts to Awake in ${activeMember.autoAwakeHours} hours.`
        : 'Sleep mode turned off.',
      'quiet',
    );
  };

  const handleUpdateAutoAwakeHours = (hours: number) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      members: house.members.map((m) =>
        m.id === activeMember.id ? { ...m, autoAwakeHours: hours } : m,
      ),
    }));
    pushToast('Sleep timer updated', `Sleep status will auto-revert after ${hours} hours.`, 'info');
  };

  const handleSendDisturbance = (reason: string, note: string) => {
    if (!activeMember) return;
    const alertId = makeId('dist');
    const createdAt = Date.now();
    mutateActiveHouse((house) => ({
      ...house,
      disturbances: [
        {
          id: alertId,
          reporterId: activeMember.id,
          reason,
          note,
          createdAt,
          acknowledgedBy: [],
        },
        ...house.disturbances,
      ],
    }));
    pushToast(
      `Quiet alert · ${reason}`,
      `${activeMember.name} is being disturbed${note ? `: ${note}` : '.'}`,
      'quiet',
    );
  };

  const handleAcknowledgeDisturbance = (alertId: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      disturbances: house.disturbances.map((d) =>
        d.id === alertId && !d.acknowledgedBy.includes(activeMember.id)
          ? { ...d, acknowledgedBy: [...d.acknowledgedBy, activeMember.id] }
          : d,
      ),
    }));
  };

  const handleUpdateQuietHours = (enabled: boolean, start: string, end: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      quietHours: { enabled, start, end },
    }));
    pushToast(
      'Quiet hours saved',
      enabled ? `Scheduled daily ${start} – ${end}.` : 'Quiet hours disabled.',
      'success',
    );
  };

  const handleAddPlannedWork = (work: {
    title: string;
    date: string;
    timeRange: string;
    details: string;
  }) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      plannedWork: [
        {
          id: makeId('pw'),
          title: work.title,
          date: work.date,
          timeRange: work.timeRange,
          details: work.details,
          createdById: activeMember.id,
          createdAt: Date.now(),
        },
        ...house.plannedWork,
      ],
    }));
    pushToast('Planned work posted', `${work.title} on ${work.date}.`, 'info');
  };

  const handleDeletePlannedWork = (id: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      plannedWork: house.plannedWork.filter((w) => w.id !== id),
    }));
  };

  // Mood of the day
  const handleUpdateMood = (emoji: string, text: string) => {
    if (!activeMember) return;
    const updatedAt = Date.now();
    mutateActiveHouse((house) => ({
      ...house,
      members: house.members.map((m) =>
        m.id === activeMember.id ? { ...m, mood: { emoji, text, updatedAt } } : m,
      ),
    }));
    pushToast('Mood updated', `${emoji} ${text}`, 'success');
  };

  // Anonymous rate-limit helper
  const tryConsumeAnonymousSlot = (): boolean => {
    if (!activeHouse || !activeMember) return false;
    const currentTs = Date.now();
    const existing = activeHouse.anonymousPostTimestamps[activeMember.id] ?? [];
    const check = checkAnonymousRateLimit(existing, currentTs);
    if (!check.allowed) {
      pushToast(
        'Anonymous rate limit reached',
        `To keep house notes respectful, please wait ${check.retryAfterSeconds}s before posting anonymously again.`,
        'urgent',
      );
      return false;
    }
    return true;
  };

  // Module 2: Complaints & Comments
  const handleAddComplaint = (input: {
    title: string;
    description: string;
    category: ComplaintCategory;
    isAnonymous: boolean;
    visibility: ComplaintVisibility;
  }): boolean => {
    if (!activeMember) return false;
    if (input.isAnonymous && !tryConsumeAnonymousSlot()) return false;

    const ts = Date.now();
    mutateActiveHouse((house) => {
      const prevTs = house.anonymousPostTimestamps[activeMember.id] ?? [];
      return {
        ...house,
        complaints: [
          {
            id: makeId('cmp'),
            title: input.title,
            description: input.description,
            category: input.category,
            authorId: activeMember.id,
            isAnonymous: input.isAnonymous,
            visibility: input.visibility,
            status: 'open',
            createdAt: ts,
            reportedBy: [],
            comments: [],
          },
          ...house.complaints,
        ],
        anonymousPostTimestamps: input.isAnonymous
          ? { ...house.anonymousPostTimestamps, [activeMember.id]: [...prevTs, ts] }
          : house.anonymousPostTimestamps,
      };
    });
    pushToast('Complaint submitted', input.title, 'info');
    return true;
  };

  const handleUpdateComplaintStatus = (complaintId: string, status: ComplaintStatus) => {
    mutateActiveHouse((house) => ({
      ...house,
      complaints: house.complaints.map((c) => (c.id === complaintId ? { ...c, status } : c)),
    }));
  };

  const handleAddComplaintComment = (
    complaintId: string,
    text: string,
    isAnonymous: boolean,
  ): boolean => {
    if (!activeMember) return false;
    if (isAnonymous && !tryConsumeAnonymousSlot()) return false;
    const ts = Date.now();

    mutateActiveHouse((house) => {
      const prevTs = house.anonymousPostTimestamps[activeMember.id] ?? [];
      return {
        ...house,
        complaints: house.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                comments: [
                  ...c.comments,
                  {
                    id: makeId('cmt'),
                    authorId: activeMember.id,
                    isAnonymous,
                    text,
                    createdAt: ts,
                    reportedBy: [],
                  },
                ],
              }
            : c,
        ),
        anonymousPostTimestamps: isAnonymous
          ? { ...house.anonymousPostTimestamps, [activeMember.id]: [...prevTs, ts] }
          : house.anonymousPostTimestamps,
      };
    });
    return true;
  };

  const handleReportComplaint = (complaintId: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      complaints: house.complaints.map((c) =>
        c.id === complaintId && !c.reportedBy.includes(activeMember.id)
          ? { ...c, reportedBy: [...c.reportedBy, activeMember.id] }
          : c,
      ),
    }));
    pushToast('Reported to Admins', 'House admins have been alerted to review this item.', 'urgent');
  };

  const handleReportComplaintComment = (complaintId: string, commentId: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      complaints: house.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              comments: c.comments.map((cm) =>
                cm.id === commentId && !cm.reportedBy.includes(activeMember.id)
                  ? { ...cm, reportedBy: [...cm.reportedBy, activeMember.id] }
                  : cm,
              ),
            }
          : c,
      ),
    }));
    pushToast('Comment reported', 'Flagged for admin review.', 'urgent');
  };

  const handleAddAnnouncementComment = (
    announcementId: string,
    text: string,
    isAnonymous: boolean,
  ): boolean => {
    if (!activeMember) return false;
    if (isAnonymous && !tryConsumeAnonymousSlot()) return false;
    const ts = Date.now();

    mutateActiveHouse((house) => {
      const prevTs = house.anonymousPostTimestamps[activeMember.id] ?? [];
      return {
        ...house,
        announcements: house.announcements.map((a) =>
          a.id === announcementId
            ? {
                ...a,
                comments: [
                  ...a.comments,
                  {
                    id: makeId('acmt'),
                    authorId: activeMember.id,
                    isAnonymous,
                    text,
                    createdAt: ts,
                    reportedBy: [],
                  },
                ],
              }
            : a,
        ),
        anonymousPostTimestamps: isAnonymous
          ? { ...house.anonymousPostTimestamps, [activeMember.id]: [...prevTs, ts] }
          : house.anonymousPostTimestamps,
      };
    });
    return true;
  };

  const handleReportAnnouncementComment = (announcementId: string, commentId: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      announcements: house.announcements.map((a) =>
        a.id === announcementId
          ? {
              ...a,
              comments: a.comments.map((cm) =>
                cm.id === commentId && !cm.reportedBy.includes(activeMember.id)
                  ? { ...cm, reportedBy: [...cm.reportedBy, activeMember.id] }
                  : cm,
              ),
            }
          : a,
      ),
    }));
    pushToast('Comment reported', 'Flagged for admin review.', 'urgent');
  };

  // Module 3: Tasks
  const handleAddTask = (input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    assigneeId: string | null;
    dueDate: string;
    recurrence: TaskRecurrence;
    isUrgentQuickAlert?: boolean;
  }) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      tasks: [
        {
          id: makeId('task'),
          title: input.title,
          category: input.category,
          priority: input.priority,
          assigneeId: input.assigneeId,
          dueDate: input.dueDate,
          status: 'todo',
          recurrence: input.recurrence,
          isUrgentQuickAlert: Boolean(input.isUrgentQuickAlert),
          createdById: activeMember.id,
          createdAt: Date.now(),
        },
        ...house.tasks,
      ],
    }));
    if (input.isUrgentQuickAlert || input.priority === 'urgent') {
      pushToast('Urgent house alert', `${input.title} — tap "I'll do it" to claim.`, 'urgent');
    } else {
      pushToast('Task added', input.title, 'success');
    }
  };

  const handleUpdateTaskStatus = (taskId: string, status: TaskStatus) => {
    mutateActiveHouse((house) => ({
      ...house,
      tasks: house.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  };

  const handleClaimTask = (taskId: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      tasks: house.tasks.map((t) =>
        t.id === taskId
          ? { ...t, assigneeId: activeMember.id, status: t.status === 'done' ? 'done' : 'in_progress' }
          : t,
      ),
    }));
    pushToast('Task claimed', `${activeMember.name} is taking care of it.`, 'success');
  };

  const handleDeleteTask = (taskId: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      tasks: house.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleUpdatePantryIngredients = (ingredients: string[]) => {
    mutateActiveHouse((house) => ({
      ...house,
      pantryIngredients: ingredients,
    }));
  };

  // Module 4: Groceries
  const handleAddGrocery = (name: string, quantity: string) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      groceries: [
        {
          id: makeId('groc'),
          name,
          quantity,
          addedById: activeMember.id,
          checked: false,
          pricePaid: null,
          paidById: null,
          receiptImage: null,
          receiptNote: '',
          checkedAt: null,
          settled: false,
        },
        ...house.groceries,
      ],
    }));
    pushToast('Added to groceries', `${name} (${quantity})`, 'info');
  };

  const handleCheckOffGrocery = (input: {
    itemId: string;
    pricePaid: number;
    paidById: string;
    receiptImage: string | null;
    receiptNote: string;
  }) => {
    mutateActiveHouse((house) => ({
      ...house,
      groceries: house.groceries.map((g) =>
        g.id === input.itemId
          ? {
              ...g,
              checked: true,
              pricePaid: input.pricePaid,
              paidById: input.paidById,
              receiptImage: input.receiptImage,
              receiptNote: input.receiptNote,
              checkedAt: Date.now(),
              settled: false,
            }
          : g,
      ),
    }));
    pushToast('Item checked off', `Logged $${input.pricePaid.toFixed(2)} toward the house split.`, 'success');
  };

  const handleUncheckGrocery = (itemId: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      groceries: house.groceries.map((g) =>
        g.id === itemId
          ? { ...g, checked: false, settled: false }
          : g,
      ),
    }));
  };

  const handleDeleteGrocery = (itemId: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      groceries: house.groceries.filter((g) => g.id !== itemId),
    }));
  };

  const handleSettleAll = () => {
    mutateActiveHouse((house) => ({
      ...house,
      groceries: house.groceries.map((g) => (g.checked ? { ...g, settled: true } : g)),
    }));
    pushToast('Balances settled', 'All checked grocery bills marked as settled.', 'success');
  };

  // Announcements, settings & members
  const handleAddAnnouncement = (input: { title: string; body: string; pinned: boolean }) => {
    if (!activeMember) return;
    mutateActiveHouse((house) => ({
      ...house,
      announcements: [
        {
          id: makeId('ann'),
          title: input.title,
          body: input.body,
          authorId: activeMember.id,
          pinned: input.pinned,
          createdAt: Date.now(),
          comments: [],
        },
        ...house.announcements,
      ],
    }));
    pushToast('Announcement posted', input.title, 'success');
  };

  const handleTogglePinAnnouncement = (id: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      announcements: house.announcements.map((a) =>
        a.id === id ? { ...a, pinned: !a.pinned } : a,
      ),
    }));
  };

  const handleToggleModule = (moduleKey: ModuleKey) => {
    mutateActiveHouse((house) => ({
      ...house,
      enabledModules: {
        ...house.enabledModules,
        [moduleKey]: !house.enabledModules[moduleKey],
      },
    }));
  };

  const handleUpdateHouseWifiAndRules = (wifiName: string, wifiPassword: string, rules: string[]) => {
    mutateActiveHouse((house) => ({
      ...house,
      wifiName,
      wifiPassword,
      houseRules: rules,
    }));
    pushToast('House info saved', 'Wi-Fi and house rules updated.', 'success');
  };

  const handleAddMember = (name: string, role: 'admin' | 'member') => {
    const initials = name
      .split(' ')
      .map((p) => p[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'HM';
    mutateActiveHouse((house) => ({
      ...house,
      members: [
        ...house.members,
        {
          id: makeId('m'),
          name,
          role,
          initials,
          avatarBg: AVATAR_COLORS[house.members.length % AVATAR_COLORS.length],
          sleepStatus: 'awake',
          sleepStartedAt: null,
          autoAwakeHours: 8,
          mood: null,
        },
      ],
    }));
    pushToast('Member added', `${name} joined as ${role}.`, 'success');
  };

  const handleToggleMemberRole = (memberId: string) => {
    mutateActiveHouse((house) => ({
      ...house,
      members: house.members.map((m) =>
        m.id === memberId ? { ...m, role: m.role === 'admin' ? 'member' : 'admin' } : m,
      ),
    }));
  };

  const handleRegenerateGuestCode = () => {
    if (!activeHouse) return;
    const prefix = activeHouse.name.replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'HOME';
    const nextCode = `${prefix}-${Math.floor(100 + Math.random() * 899)}`;
    mutateActiveHouse((house) => ({ ...house, guestCode: nextCode }));
    pushToast('Guest code rotated', `New code: ${nextCode}`, 'info');
  };

  const handleResetDemoData = async () => {
    const fresh = await homebaseRepository.resetDemoState();
    setState(fresh);
    setActiveTab('home');
    pushToast('Demo restored', 'Maple Street Flat & Willow Creek Cottage reset.', 'info');
  };

  if (loading || !state || !activeHouse) {
    return (
      <div className="min-h-screen bg-[#F6F7F5] dark:bg-[#111413]">
        <div className="h-14 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#151917]/90" />
        <LoadingSkeleton />
      </div>
    );
  }

  const overdueTasks = activeHouse.enabledModules.tasks
    ? getOverdueTasks(activeHouse.tasks)
    : [];
  const unclaimedUrgentCount = activeHouse.enabledModules.tasks
    ? activeHouse.tasks.filter(
        (t) =>
          t.priority === 'urgent' &&
          t.status !== 'done' &&
          !t.assigneeId &&
          !overdueTasks.some((o) => o.id === t.id),
      ).length
    : 0;
  const tasksAttentionCount = overdueTasks.length + unclaimedUrgentCount;
  const openComplaintsCount =
    activeHouse.enabledModules.complaints && activeRole !== 'guest'
      ? activeHouse.complaints.filter((c) => c.status !== 'resolved').length
      : 0;

  return (
    <div className="min-h-screen bg-[#F6F7F5] dark:bg-[#111413] text-slate-900 dark:text-slate-100 pb-24 transition-colors">
      <TopBar
        activeHouse={activeHouse}
        activeMember={activeMember}
        activeRole={activeRole}
        theme={state.session.theme}
        onToggleTheme={handleToggleTheme}
        onOpenHouseSwitcher={() => setHouseSwitcherOpen(true)}
        onOpenPersonaSwitcher={() => setPersonaSwitcherOpen(true)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <main>
        {activeRole === 'guest' || !activeMember ? (
          <GuestView
            key={activeHouse.id}
            house={activeHouse}
            now={now}
            onExitGuestMode={handleExitGuestMode}
          />
        ) : activeTab === 'home' ? (
          <HomeDashboard
            key={activeHouse.id}
            house={activeHouse}
            currentMember={activeMember}
            currentRole={activeRole}
            now={now}
            onToggleSleep={handleToggleSleep}
            onUpdateMood={handleUpdateMood}
            onNavigateTab={setActiveTab}
            onAddAnnouncementComment={handleAddAnnouncementComment}
            onReportComment={handleReportAnnouncementComment}
            onClaimTask={handleClaimTask}
          />
        ) : activeTab === 'quiet' && activeHouse.enabledModules.sleepQuiet ? (
          <SleepQuietView
            key={activeHouse.id}
            house={activeHouse}
            currentMember={activeMember}
            currentRole={activeRole}
            now={now}
            onToggleSleep={handleToggleSleep}
            onUpdateAutoAwakeHours={handleUpdateAutoAwakeHours}
            onSendDisturbance={handleSendDisturbance}
            onAcknowledgeDisturbance={handleAcknowledgeDisturbance}
            onUpdateQuietHours={handleUpdateQuietHours}
            onAddPlannedWork={handleAddPlannedWork}
            onDeletePlannedWork={handleDeletePlannedWork}
          />
        ) : activeTab === 'tasks' && activeHouse.enabledModules.tasks ? (
          <TasksView
            key={activeHouse.id}
            house={activeHouse}
            currentMember={activeMember}
            onAddTask={handleAddTask}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onClaimTask={handleClaimTask}
            onDeleteTask={handleDeleteTask}
            onUpdatePantryIngredients={handleUpdatePantryIngredients}
          />
        ) : activeTab === 'groceries' && activeHouse.enabledModules.groceries ? (
          <GroceriesView
            key={activeHouse.id}
            house={activeHouse}
            currentMember={activeMember}
            onAddGrocery={handleAddGrocery}
            onCheckOffGrocery={handleCheckOffGrocery}
            onUncheckGrocery={handleUncheckGrocery}
            onDeleteGrocery={handleDeleteGrocery}
            onSettleAll={handleSettleAll}
          />
        ) : (
          <MoreView
            key={activeHouse.id}
            house={activeHouse}
            currentMember={activeMember}
            currentRole={activeRole}
            now={now}
            onAddComplaint={handleAddComplaint}
            onUpdateComplaintStatus={handleUpdateComplaintStatus}
            onAddComplaintComment={handleAddComplaintComment}
            onReportComplaint={handleReportComplaint}
            onReportComplaintComment={handleReportComplaintComment}
            onAddAnnouncement={handleAddAnnouncement}
            onTogglePinAnnouncement={handleTogglePinAnnouncement}
            onToggleModule={handleToggleModule}
            onUpdateHouseWifiAndRules={handleUpdateHouseWifiAndRules}
            onAddMember={handleAddMember}
            onToggleMemberRole={handleToggleMemberRole}
            onRegenerateGuestCode={handleRegenerateGuestCode}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      <BottomNav
        visibleTabs={visibleTabs}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        badges={{
          tasks: tasksAttentionCount,
          more: openComplaintsCount,
        }}
      />

      <HouseSwitcherModal
        open={houseSwitcherOpen}
        onClose={() => setHouseSwitcherOpen(false)}
        houses={state.houses}
        activeHouseId={activeHouse.id}
        isGuestSession={state.session.isGuestSession}
        onSelectHouse={handleSelectHouse}
        onCreateHouse={handleCreateHouse}
        onJoinGuestCode={handleJoinGuestCode}
      />

      <PersonaSwitcherModal
        open={personaSwitcherOpen}
        onClose={() => setPersonaSwitcherOpen(false)}
        house={activeHouse}
        activeMemberId={activeMember?.id ?? ''}
        isGuestSession={state.session.isGuestSession}
        onSelectMember={handleSelectMember}
        onEnterGuestMode={handleEnterGuestMode}
      />
    </div>
  );
}
