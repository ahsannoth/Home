import type {
  Complaint,
  GroceryItem,
  HouseholdTask,
  Member,
  ModuleKey,
  MoodStatus,
  SleepStatus,
  TabKey,
  TaskPriority,
  UserRole,
} from '../types/homebase';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/**
 * Determines effective sleep status, auto-reverting to 'awake' after configured hours (default 8h).
 */
export function computeEffectiveSleepStatus(
  member: Pick<Member, 'sleepStatus' | 'sleepStartedAt' | 'autoAwakeHours'>,
  now: number = Date.now(),
): SleepStatus {
  if (member.sleepStatus !== 'sleeping' || member.sleepStartedAt === null) {
    return 'awake';
  }
  const durationHours = member.autoAwakeHours > 0 ? member.autoAwakeHours : 8;
  const expiresAt = member.sleepStartedAt + durationHours * HOUR_MS;
  return now >= expiresAt ? 'awake' : 'sleeping';
}

/**
 * Returns remaining sleep minutes before auto-revert, or 0 if awake/expired.
 */
export function getRemainingSleepMinutes(
  member: Pick<Member, 'sleepStatus' | 'sleepStartedAt' | 'autoAwakeHours'>,
  now: number = Date.now(),
): number {
  if (computeEffectiveSleepStatus(member, now) !== 'sleeping' || member.sleepStartedAt === null) {
    return 0;
  }
  const durationHours = member.autoAwakeHours > 0 ? member.autoAwakeHours : 8;
  const expiresAt = member.sleepStartedAt + durationHours * HOUR_MS;
  return Math.max(0, Math.ceil((expiresAt - now) / (60 * 1000)));
}

/**
 * Mood of the day expires automatically after 24 hours.
 */
export function isMoodActive(mood: MoodStatus | null, now: number = Date.now()): boolean {
  if (!mood) return false;
  return now - mood.updatedAt < DAY_MS;
}

export function getActiveMood(mood: MoodStatus | null, now: number = Date.now()): MoodStatus | null {
  return isMoodActive(mood, now) ? mood : null;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  normal: 2,
  low: 1,
};

/**
 * Returns today's local calendar date in YYYY-MM-DD format.
 */
export function toDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * A task is overdue if it is not done and its due date is strictly before today's YYYY-MM-DD key.
 */
export function isTaskOverdue(
  task: Pick<HouseholdTask, 'status' | 'dueDate'>,
  todayKey: string = toDateKey(),
): boolean {
  if (task.status === 'done') return false;
  if (!task.dueDate) return false;
  return task.dueDate < todayKey;
}

export function sortTasksByPriorityAndDue(tasks: HouseholdTask[]): HouseholdTask[] {
  return [...tasks].sort((a, b) => {
    const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (priorityDiff !== 0) return priorityDiff;
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    return b.createdAt - a.createdAt;
  });
}

export function getOverdueTasks(
  tasks: HouseholdTask[],
  todayKey: string = toDateKey(),
): HouseholdTask[] {
  return sortTasksByPriorityAndDue(tasks.filter((t) => isTaskOverdue(t, todayKey)));
}

export interface SettlementTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}

export interface MemberBalance {
  memberId: string;
  memberName: string;
  paid: number;
  share: number;
  net: number; // positive means owed money, negative means owes money
}

export interface GroceryLedger {
  totalSpent: number;
  unsettledTotal: number;
  perMemberShare: number;
  balances: MemberBalance[];
  transfers: SettlementTransfer[];
}

/**
 * Calculates running grocery totals and minimal "who owes who" settlement transfers
 * across all house members for unsettled checked items with a positive pricePaid.
 */
export function calculateGroceryLedger(
  items: GroceryItem[],
  members: Pick<Member, 'id' | 'name'>[],
): GroceryLedger {
  const paidItems = items.filter((item) => item.checked && (item.pricePaid ?? 0) > 0);
  const totalSpent = roundCurrency(
    paidItems.reduce((sum, item) => sum + (item.pricePaid ?? 0), 0),
  );

  const unsettledItems = paidItems.filter((item) => !item.settled && item.paidById);
  const unsettledTotal = roundCurrency(
    unsettledItems.reduce((sum, item) => sum + (item.pricePaid ?? 0), 0),
  );

  if (members.length === 0) {
    return {
      totalSpent,
      unsettledTotal,
      perMemberShare: 0,
      balances: [],
      transfers: [],
    };
  }

  const paidByMember = new Map<string, number>();
  for (const m of members) {
    paidByMember.set(m.id, 0);
  }
  for (const item of unsettledItems) {
    if (item.paidById && paidByMember.has(item.paidById)) {
      paidByMember.set(
        item.paidById,
        (paidByMember.get(item.paidById) ?? 0) + (item.pricePaid ?? 0),
      );
    }
  }

  const perMemberShare = unsettledTotal / members.length;

  const balances: MemberBalance[] = members.map((m) => {
    const paid = roundCurrency(paidByMember.get(m.id) ?? 0);
    const share = roundCurrency(perMemberShare);
    const net = roundCurrency(paid - share);
    return {
      memberId: m.id,
      memberName: m.name,
      paid,
      share,
      net,
    };
  });

  // Greedy minimal settlement matching debtors with creditors
  const creditors = balances
    .filter((b) => b.net > 0.01)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.net - a.net);

  const debtors = balances
    .filter((b) => b.net < -0.01)
    .map((b) => ({ ...b, owe: Math.abs(b.net) }))
    .sort((a, b) => b.owe - a.owe);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = roundCurrency(Math.min(debtor.owe, creditor.net));

    if (amount >= 0.01) {
      transfers.push({
        fromId: debtor.memberId,
        fromName: debtor.memberName,
        toId: creditor.memberId,
        toName: creditor.memberName,
        amount,
      });
    }

    debtor.owe = roundCurrency(debtor.owe - amount);
    creditor.net = roundCurrency(creditor.net - amount);

    if (debtor.owe < 0.01) i += 1;
    if (creditor.net < 0.01) j += 1;
  }

  return {
    totalSpent,
    unsettledTotal,
    perMemberShare: roundCurrency(perMemberShare),
    balances,
    transfers,
  };
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Enforces rate limits on anonymous posts/comments so anonymity cannot be abused for spam or bullying.
 * Default: max 3 anonymous actions per 5 minutes.
 */
export function checkAnonymousRateLimit(
  timestamps: number[],
  now: number = Date.now(),
  maxActions: number = 3,
  windowMs: number = 5 * 60 * 1000,
): RateLimitResult {
  const recent = timestamps.filter((ts) => now - ts < windowMs).sort((a, b) => a - b);
  if (recent.length < maxActions) {
    return {
      allowed: true,
      remaining: maxActions - recent.length,
      retryAfterSeconds: 0,
    };
  }
  const oldestInWindow = recent[0];
  const retryAfterMs = Math.max(0, windowMs - (now - oldestInWindow));
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
  };
}

/**
 * Returns visible bottom navigation tabs based on role and house module toggles.
 */
export function getVisibleTabs(
  role: UserRole,
  enabledModules: Record<ModuleKey, boolean>,
): TabKey[] {
  if (role === 'guest') {
    return ['home'];
  }
  const tabs: TabKey[] = ['home'];
  if (enabledModules.sleepQuiet) tabs.push('quiet');
  if (enabledModules.tasks) tabs.push('tasks');
  if (enabledModules.groceries) tabs.push('groceries');
  tabs.push('more');
  return tabs;
}

export function canViewComplaint(
  complaint: Pick<Complaint, 'visibility' | 'authorId'>,
  viewerId: string,
  viewerRole: UserRole,
): boolean {
  if (viewerRole === 'guest') return false;
  if (viewerRole === 'admin') return true;
  if (complaint.visibility === 'house') return true;
  return complaint.authorId === viewerId;
}

export function canSeeAnonymousAuthor(viewerRole: UserRole): boolean {
  return viewerRole === 'admin';
}

export function formatClockTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diffMin = Math.floor((now - timestamp) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
