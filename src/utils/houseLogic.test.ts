import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOUR_MS,
  DAY_MS,
  computeEffectiveSleepStatus,
  getRemainingSleepMinutes,
  isMoodActive,
  getOverdueTasks,
  calculateGroceryLedger,
  checkAnonymousRateLimit,
  getVisibleTabs,
  canViewComplaint,
} from './houseLogic';
import type { GroceryItem, HouseholdTask } from '../types/homebase';

test('sleep status auto-reverts to awake after configured hours', () => {
  const start = 1_700_000_000_000;
  const member = {
    sleepStatus: 'sleeping' as const,
    sleepStartedAt: start,
    autoAwakeHours: 8,
  };

  assert.equal(computeEffectiveSleepStatus(member, start + 7 * HOUR_MS), 'sleeping');
  assert.equal(getRemainingSleepMinutes(member, start + 7 * HOUR_MS), 60);
  assert.equal(computeEffectiveSleepStatus(member, start + 8 * HOUR_MS), 'awake');
  assert.equal(getRemainingSleepMinutes(member, start + 8 * HOUR_MS), 0);
});

test('mood of the day expires after 24 hours', () => {
  const start = 1_700_000_000_000;
  const mood = { emoji: '☕', text: 'Working quietly', updatedAt: start };

  assert.equal(isMoodActive(mood, start + 23 * HOUR_MS), true);
  assert.equal(isMoodActive(mood, start + DAY_MS), false);
});

test('overdue tasks exclude done tasks and sort strictly by priority', () => {
  const today = '2026-12-09';
  const tasks: HouseholdTask[] = [
    {
      id: 't1',
      title: 'Low overdue',
      category: 'cleaning',
      priority: 'low',
      assigneeId: 'm1',
      dueDate: '2026-12-07',
      status: 'todo',
      recurrence: 'once',
      isUrgentQuickAlert: false,
      createdById: 'm1',
      createdAt: 10,
    },
    {
      id: 't2',
      title: 'Urgent overdue',
      category: 'urgent_alert',
      priority: 'urgent',
      assigneeId: null,
      dueDate: '2026-12-08',
      status: 'in_progress',
      recurrence: 'once',
      isUrgentQuickAlert: true,
      createdById: 'm1',
      createdAt: 20,
    },
    {
      id: 't3',
      title: 'Done overdue should hide',
      category: 'cleaning',
      priority: 'urgent',
      assigneeId: 'm1',
      dueDate: '2026-12-05',
      status: 'done',
      recurrence: 'once',
      isUrgentQuickAlert: false,
      createdById: 'm1',
      createdAt: 30,
    },
    {
      id: 't4',
      title: 'Due today not overdue',
      category: 'cooking',
      priority: 'high',
      assigneeId: 'm2',
      dueDate: '2026-12-09',
      status: 'todo',
      recurrence: 'once',
      isUrgentQuickAlert: false,
      createdById: 'm1',
      createdAt: 40,
    },
  ];

  const overdue = getOverdueTasks(tasks, today);
  assert.deepEqual(
    overdue.map((t) => t.id),
    ['t2', 't1'],
  );
});

test('grocery ledger computes equal split and minimal who-owes-who transfers', () => {
  const members = [
    { id: 'm1', name: 'Maya' },
    { id: 'm2', name: 'Sam' },
    { id: 'm3', name: 'Leo' },
    { id: 'm4', name: 'Priya' },
  ];

  const items: GroceryItem[] = [
    {
      id: 'g1',
      name: 'Coffee beans',
      quantity: '1 bag',
      addedById: 'm2',
      checked: true,
      pricePaid: 24,
      paidById: 'm1',
      receiptImage: null,
      receiptNote: '',
      checkedAt: 1000,
      settled: false,
    },
    {
      id: 'g2',
      name: 'Oat milk',
      quantity: '2 cartons',
      addedById: 'm1',
      checked: true,
      pricePaid: 16,
      paidById: 'm2',
      receiptImage: null,
      receiptNote: '',
      checkedAt: 2000,
      settled: false,
    },
    {
      id: 'g3',
      name: 'Sourdough',
      quantity: '1 loaf',
      addedById: 'm3',
      checked: false,
      pricePaid: null,
      paidById: null,
      receiptImage: null,
      receiptNote: '',
      checkedAt: null,
      settled: false,
    },
  ];

  const ledger = calculateGroceryLedger(items, members);
  assert.equal(ledger.totalSpent, 40);
  assert.equal(ledger.perMemberShare, 10);
  assert.deepEqual(ledger.transfers, [
    { fromId: 'm3', fromName: 'Leo', toId: 'm1', toName: 'Maya', amount: 10 },
    { fromId: 'm4', fromName: 'Priya', toId: 'm1', toName: 'Maya', amount: 4 },
    { fromId: 'm4', fromName: 'Priya', toId: 'm2', toName: 'Sam', amount: 6 },
  ]);
});

test('anonymous rate limit blocks after 3 actions within 5 minutes', () => {
  const now = 1_700_000_000_000;
  const timestamps = [now - 240_000, now - 120_000, now - 30_000];
  const blocked = checkAnonymousRateLimit(timestamps, now, 3, 300_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 60);

  const allowedLater = checkAnonymousRateLimit(timestamps, now + 61_000, 3, 300_000);
  assert.equal(allowedLater.allowed, true);
  assert.equal(allowedLater.remaining, 1);
});

test('visible tabs and complaint visibility respect role and enabled modules', () => {
  assert.deepEqual(
    getVisibleTabs('guest', { sleepQuiet: true, complaints: true, tasks: true, groceries: true }),
    ['home'],
  );
  assert.deepEqual(
    getVisibleTabs('member', { sleepQuiet: true, complaints: true, tasks: false, groceries: true }),
    ['home', 'quiet', 'groceries', 'more'],
  );

  const adminOnlyComplaint = { visibility: 'admin_only' as const, authorId: 'm2' };
  assert.equal(canViewComplaint(adminOnlyComplaint, 'm1', 'admin'), true);
  assert.equal(canViewComplaint(adminOnlyComplaint, 'm2', 'member'), true);
  assert.equal(canViewComplaint(adminOnlyComplaint, 'm3', 'member'), false);
  assert.equal(canViewComplaint(adminOnlyComplaint, 'guest', 'guest'), false);
});
