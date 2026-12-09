import React, { useState } from 'react';
import {
  AlertTriangle,
  Plus,
  ChefHat,
  RefreshCw,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Trash2,
  Loader2,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  House,
  HouseholdTask,
  Member,
  TaskCategory,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../../types/homebase';
import { getOverdueTasks, sortTasksByPriorityAndDue, toDateKey } from '../../utils/houseLogic';
import {
  fetchChoreRotation,
  fetchCookSuggestions,
  type ChoreRotationSuggestion,
  type CookMealSuggestion,
} from '../../services/aiService';
import { Card, EmptyState, ModalSheet } from '../ui/CommonUI';

interface TasksViewProps {
  house: House;
  currentMember: Member;
  onAddTask: (input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    assigneeId: string | null;
    dueDate: string;
    recurrence: TaskRecurrence;
    isUrgentQuickAlert?: boolean;
  }) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onClaimTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onUpdatePantryIngredients: (ingredients: string[]) => void;
}

const URGENT_TEMPLATES = [
  'Stove left on',
  'Heating still on',
  'Front door unlocked',
  'Water tap dripping',
];

export function TasksView({
  house,
  currentMember,
  onAddTask,
  onUpdateTaskStatus,
  onClaimTask,
  onDeleteTask,
  onUpdatePantryIngredients,
}: TasksViewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('cleaning');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [assigneeId, setAssigneeId] = useState<string>(currentMember.id);
  const [dueDate, setDueDate] = useState<string>(toDateKey());
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('once');

  const [customUrgentOpen, setCustomUrgentOpen] = useState(false);
  const [customUrgentText, setCustomUrgentText] = useState('');

  // Status filter
  const [statusFilter, setStatusFilter] = useState<'active' | 'done'>('active');

  // AI Chore Rotation modal
  const [rotationModalOpen, setRotationModalOpen] = useState(false);
  const [rotationLoading, setRotationLoading] = useState(false);
  const [rotationError, setRotationError] = useState('');
  const [rotationResult, setRotationResult] = useState<ChoreRotationSuggestion | null>(null);

  // AI Cook modal
  const [cookModalOpen, setCookModalOpen] = useState(false);
  const [ingredientInput, setIngredientInput] = useState('');
  const [cookLoading, setCookLoading] = useState(false);
  const [cookError, setCookError] = useState('');
  const [cookMeals, setCookMeals] = useState<CookMealSuggestion[]>([]);

  const todayKey = toDateKey();
  const overdueTasks = getOverdueTasks(house.tasks, todayKey);
  const overdueIds = new Set(overdueTasks.map((t) => t.id));

  const upcomingActiveTasks = sortTasksByPriorityAndDue(
    house.tasks.filter((t) => t.status !== 'done' && !overdueIds.has(t.id)),
  );
  const completedTasks = sortTasksByPriorityAndDue(
    house.tasks.filter((t) => t.status === 'done'),
  );

  const getMemberName = (id: string | null) =>
    id ? house.members.find((m) => m.id === id)?.name ?? 'Housemate' : 'Unassigned';

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      category,
      priority,
      assigneeId: assigneeId || null,
      dueDate: dueDate || todayKey,
      recurrence,
    });
    setTitle('');
    setPriority('normal');
    setRecurrence('once');
    setCreateOpen(false);
  };

  const handleQuickUrgent = (alertTitle: string) => {
    onAddTask({
      title: alertTitle,
      category: 'urgent_alert',
      priority: 'urgent',
      assigneeId: null,
      dueDate: todayKey,
      recurrence: 'once',
      isUrgentQuickAlert: true,
    });
  };

  const handleCustomUrgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrgentText.trim()) return;
    handleQuickUrgent(customUrgentText.trim());
    setCustomUrgentText('');
    setCustomUrgentOpen(false);
  };

  const handleSuggestRotation = async () => {
    setRotationModalOpen(true);
    setRotationLoading(true);
    setRotationError('');
    try {
      const result = await fetchChoreRotation({
        houseName: house.name,
        members: house.members.map((m) => ({ id: m.id, name: m.name })),
        tasks: house.tasks.map((t) => ({
          title: t.title,
          category: t.category,
          assigneeId: t.assigneeId ?? '',
          status: t.status,
          recurrence: t.recurrence,
        })),
      });
      setRotationResult(result);
    } catch (err) {
      setRotationError(err instanceof Error ? err.message : 'Unable to reach AI rotation helper.');
    } finally {
      setRotationLoading(false);
    }
  };

  const handleApplyRotation = () => {
    if (!rotationResult) return;
    rotationResult.assignments.forEach((item, idx) => {
      const matchedMember =
        house.members.find((m) => m.id === item.assigneeId) ??
        house.members.find((m) => m.name.toLowerCase() === item.assigneeName.toLowerCase()) ??
        house.members[idx % house.members.length];
      onAddTask({
        title: `${item.title} (${item.scheduleNote})`,
        category: item.category === 'cooking' ? 'cooking' : item.category === 'cleaning' ? 'cleaning' : 'general',
        priority: 'normal',
        assigneeId: matchedMember?.id ?? null,
        dueDate: todayKey,
        recurrence: item.recurrence === 'daily' || item.recurrence === 'weekly' ? item.recurrence : 'weekly',
      });
    });
    setRotationModalOpen(false);
  };

  const handleAddIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = ingredientInput.trim().toLowerCase();
    if (!cleaned) return;
    if (!house.pantryIngredients.includes(cleaned)) {
      onUpdatePantryIngredients([...house.pantryIngredients, cleaned]);
    }
    setIngredientInput('');
  };

  const handleRemoveIngredient = (item: string) => {
    onUpdatePantryIngredients(house.pantryIngredients.filter((ing) => ing !== item));
  };

  const handleSuggestMeals = async () => {
    setCookLoading(true);
    setCookError('');
    try {
      const res = await fetchCookSuggestions({
        ingredients: house.pantryIngredients,
        servings: house.members.length,
      });
      setCookMeals(res.meals || []);
    } catch (err) {
      setCookError(err instanceof Error ? err.message : 'Unable to reach AI cooking helper.');
    } finally {
      setCookLoading(false);
    }
  };

  const renderTaskRow = (task: HouseholdTask, isOverdueRow: boolean) => {
    const isDone = task.status === 'done';
    const isUrgentUnclaimed = task.priority === 'urgent' && !isDone && task.assigneeId !== currentMember.id;

    return (
      <div
        key={task.id}
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          task.priority === 'urgent' && !isDone
            ? 'border-red-300 dark:border-red-900/80 bg-red-50/70 dark:bg-[#2A1717]'
            : isOverdueRow
              ? 'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/50 dark:bg-[#221D13]'
              : 'border-slate-200/85 dark:border-slate-800 bg-white dark:bg-[#191D1B]'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onUpdateTaskStatus(task.id, isDone ? 'todo' : 'done')}
            aria-label={isDone ? `Mark "${task.title}" as to do` : `Mark "${task.title}" as done`}
            className="min-w-[44px] min-h-[44px] -ml-2 -my-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-[#2B5B4E] dark:text-slate-400 dark:hover:text-[#75C4AD] shrink-0"
          >
            {isDone ? (
              <CheckCircle2 className="w-5 h-5 text-[#2B5B4E] dark:text-[#75C4AD]" />
            ) : (
              <Circle className="w-5 h-5" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-semibold ${
                isDone
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {task.title}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span
                className={`capitalize font-medium ${
                  task.priority === 'urgent'
                    ? 'text-red-700 dark:text-red-400'
                    : task.priority === 'high'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {task.priority}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{task.category.replace('_', ' ')}</span>
              <span aria-hidden="true">·</span>
              <span>{getMemberName(task.assigneeId)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{task.dueDate}</span>
              {task.recurrence !== 'once' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{task.recurrence}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:shrink-0 pl-9 sm:pl-0">
          {isUrgentUnclaimed ? (
            <button
              type="button"
              onClick={() => onClaimTask(task.id)}
              className="min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              I&apos;ll do it
            </button>
          ) : null}

          {!isDone ? (
            <select
              aria-label={`Change status for ${task.title}`}
              value={task.status}
              onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
              className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111413] text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </select>
          ) : null}

          <button
            type="button"
            onClick={() => onDeleteTask(task.id)}
            aria-label={`Delete task ${task.title}`}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header + Primary Create + AI Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Chores &amp; Tasks
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Cooking &amp; cleaning rosters, overdue priorities, and urgent quick reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSuggestRotation}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#191D1B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#2B5B4E] dark:text-[#75C4AD]" />
            Suggest a fair rotation
          </button>

          <button
            type="button"
            onClick={() => setCookModalOpen(true)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#191D1B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ChefHat className="w-3.5 h-3.5 text-[#2B5B4E] dark:text-[#75C4AD]" />
            Suggest what to cook
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New task
          </button>
        </div>
      </div>

      {/* Urgent Quick Reminders */}
      <Card>
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-red-600 dark:text-red-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Urgent Quick Reminders
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Sends a house-wide alert until someone taps &ldquo;I&apos;ll do it&rdquo;
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {URGENT_TEMPLATES.map((tpl) => (
            <button
              key={tpl}
              type="button"
              onClick={() => handleQuickUrgent(tpl)}
              className="min-h-[44px] px-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/60 text-xs font-semibold text-red-800 dark:text-red-200 transition-colors whitespace-nowrap"
            >
              {tpl}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomUrgentOpen(!customUrgentOpen)}
            className="min-h-[44px] px-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            + Custom alert
          </button>
        </div>

        {customUrgentOpen ? (
          <form onSubmit={handleCustomUrgent} className="mt-3 flex gap-2">
            <input
              type="text"
              value={customUrgentText}
              onChange={(e) => setCustomUrgentText(e.target.value)}
              placeholder="e.g. Fridge door left cracked open"
              aria-label="Custom urgent reminder"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Send alert
            </button>
          </form>
        ) : null}
      </Card>

      {/* Overdue Section (Always visible, sorted by priority) */}
      <Card>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Overdue (Sorted by Priority)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {overdueTasks.length} {overdueTasks.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        {overdueTasks.length === 0 ? (
          <div className="rounded-xl bg-slate-50 dark:bg-[#141816] px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
            All caught up — zero overdue chores in {house.name}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {overdueTasks.map((t) => renderTaskRow(t, true))}
          </div>
        )}
      </Card>

      {/* Upcoming / Active vs Done */}
      <Card>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Household Roster
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'active'
                  ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Upcoming ({upcomingActiveTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('done')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'done'
                  ? 'bg-white dark:bg-[#191D1B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Done ({completedTasks.length})
            </button>
          </div>
        </div>

        {statusFilter === 'active' ? (
          upcomingActiveTasks.length === 0 ? (
            <EmptyState
              icon={<Clock className="w-5 h-5" />}
              title="No upcoming chores scheduled"
              description="Create a cooking or cleaning task, or let Gemini suggest a fair weekly rotation."
              action={
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2B5B4E] text-white text-xs font-semibold"
                >
                  Add first task
                </button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingActiveTasks.map((t) => renderTaskRow(t, false))}
            </div>
          )
        ) : completedTasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="No completed tasks yet"
            description="Completed tasks appear here so everyone can see what's been handled."
          />
        ) : (
          <div className="space-y-2.5">{completedTasks.map((t) => renderTaskRow(t, false))}</div>
        )}
      </Card>

      {/* Create Task Modal */}
      <ModalSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Household Task"
        subtitle="Assign cleaning, cooking, or recurring house chores."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vacuum living room rug"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="cleaning">Cleaning</option>
                <option value="cooking">Cooking</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="task-assignee"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Assignee
              </label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {house.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="task-due"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Due date
              </label>
              <input
                id="task-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="task-recurrence"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Repeats
              </label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="once">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm transition-colors"
          >
            Save Task
          </button>
        </form>
      </ModalSheet>

      {/* AI Fair Rotation Modal */}
      <ModalSheet
        open={rotationModalOpen}
        onClose={() => setRotationModalOpen(false)}
        title="Fair Chore Rotation Suggestion"
        subtitle="Balanced across your current housemates using Gemini."
      >
        {rotationLoading ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#2B5B4E] dark:text-[#75C4AD]" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Balancing weekly cooking and cleaning tasks...
            </p>
          </div>
        ) : rotationError ? (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-4 space-y-3">
            <p className="text-sm text-red-800 dark:text-red-200">{rotationError}</p>
            <button
              type="button"
              onClick={handleSuggestRotation}
              className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : rotationResult ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {rotationResult.summary}
            </p>
            <div className="space-y-2">
              {rotationResult.assignments.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.assigneeName} · {item.scheduleNote} · {item.recurrence}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleApplyRotation}
              className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm transition-colors"
            >
              Add These to Roster
            </button>
          </div>
        ) : null}
      </ModalSheet>

      {/* AI What to Cook Modal */}
      <ModalSheet
        open={cookModalOpen}
        onClose={() => setCookModalOpen(false)}
        title="Suggest What to Cook"
        subtitle="Add ingredients currently in your kitchen and get shared meal ideas."
      >
        <div className="space-y-4">
          <form onSubmit={handleAddIngredient} className="flex gap-2">
            <input
              type="text"
              value={ingredientInput}
              onChange={(e) => setIngredientInput(e.target.value)}
              placeholder="Add ingredient (e.g. chickpeas, tofu)"
              aria-label="Add pantry ingredient"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111413] text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap"
            >
              Add
            </button>
          </form>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Ingredients on hand ({house.pantryIngredients.length})
            </p>
            {house.pantryIngredients.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add at least one ingredient above to get meal suggestions.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {house.pantryIngredients.map((ing) => (
                  <button
                    key={ing}
                    type="button"
                    onClick={() => handleRemoveIngredient(ing)}
                    aria-label={`Remove ${ing}`}
                    className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <span>{ing}</span>
                    <span className="text-slate-400" aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={cookLoading || house.pantryIngredients.length === 0}
            onClick={handleSuggestMeals}
            className="w-full min-h-[48px] rounded-xl bg-[#2B5B4E] hover:bg-[#22493E] disabled:opacity-50 dark:bg-[#5BA892] dark:text-slate-950 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            {cookLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Thinking up dinner ideas...
              </>
            ) : (
              <>
                <UtensilsCrossed className="w-4 h-4" />
                Get Meal Ideas
              </>
            )}
          </button>

          {cookError ? (
            <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3.5 text-sm text-red-800 dark:text-red-200">
              {cookError}
            </div>
          ) : null}

          {cookMeals.length > 0 ? (
            <div className="space-y-2.5 pt-2">
              {cookMeals.map((meal, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {meal.name}
                    </h3>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {meal.prepMinutes} min
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {meal.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Uses: {meal.usesIngredients.join(', ')}
                    {meal.missingBasics.length > 0 ? ` · Helpful extras: ${meal.missingBasics.join(', ')}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onAddTask({
                        title: `Cook ${meal.name}`,
                        category: 'cooking',
                        priority: 'normal',
                        assigneeId: currentMember.id,
                        dueDate: todayKey,
                        recurrence: 'once',
                      });
                      setCookModalOpen(false);
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1"
                  >
                    Add as cooking task
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </ModalSheet>
    </div>
  );
}
