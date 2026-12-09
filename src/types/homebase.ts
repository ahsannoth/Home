export type UserRole = 'admin' | 'member' | 'guest';

export type ModuleKey = 'sleepQuiet' | 'complaints' | 'tasks' | 'groceries';

export type TabKey = 'home' | 'quiet' | 'tasks' | 'groceries' | 'more';

export type SleepStatus = 'awake' | 'sleeping';

export interface MoodStatus {
  emoji: string;
  text: string;
  updatedAt: number;
}

export interface Member {
  id: string;
  name: string;
  role: Exclude<UserRole, 'guest'>;
  initials: string;
  avatarBg: string;
  sleepStatus: SleepStatus;
  sleepStartedAt: number | null;
  autoAwakeHours: number;
  mood: MoodStatus | null;
}

export interface DisturbanceAlert {
  id: string;
  reporterId: string;
  reason: string;
  note: string;
  createdAt: number;
  acknowledgedBy: string[];
}

export interface PlannedWork {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  timeRange: string;
  details: string;
  createdById: string;
  createdAt: number;
}

export interface HouseComment {
  id: string;
  authorId: string;
  isAnonymous: boolean;
  text: string;
  createdAt: number;
  reportedBy: string[];
}

export type ComplaintStatus = 'open' | 'acknowledged' | 'resolved';
export type ComplaintVisibility = 'house' | 'admin_only';
export type ComplaintCategory = 'sleep' | 'chores' | 'noise' | 'shared_space' | 'other';

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  authorId: string;
  isAnonymous: boolean;
  visibility: ComplaintVisibility;
  status: ComplaintStatus;
  createdAt: number;
  reportedBy: string[];
  comments: HouseComment[];
}

export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskRecurrence = 'once' | 'daily' | 'weekly';
export type TaskCategory = 'cleaning' | 'cooking' | 'urgent_alert' | 'general';

export interface HouseholdTask {
  id: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  recurrence: TaskRecurrence;
  isUrgentQuickAlert: boolean;
  createdById: string;
  createdAt: number;
}

export interface GroceryItem {
  id: string;
  name: string;
  quantity: string;
  addedById: string;
  checked: boolean;
  pricePaid: number | null;
  paidById: string | null;
  receiptImage: string | null;
  receiptNote: string;
  checkedAt: number | null;
  settled: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  authorId: string;
  pinned: boolean;
  createdAt: number;
  comments: HouseComment[];
}

export interface QuietHoursConfig {
  enabled: boolean;
  start: string; // HH:mm
  end: string;   // HH:mm
}

export interface House {
  id: string;
  name: string;
  subtitle: string;
  houseType: 'flatmates' | 'family' | 'host';
  guestCode: string;
  wifiName: string;
  wifiPassword: string;
  houseRules: string[];
  quietHours: QuietHoursConfig;
  enabledModules: Record<ModuleKey, boolean>;
  members: Member[];
  disturbances: DisturbanceAlert[];
  plannedWork: PlannedWork[];
  complaints: Complaint[];
  tasks: HouseholdTask[];
  groceries: GroceryItem[];
  announcements: Announcement[];
  pantryIngredients: string[];
  anonymousPostTimestamps: Record<string, number[]>;
}

export interface ActiveSession {
  activeHouseId: string;
  activeMemberId: string;
  isGuestSession: boolean;
  guestHouseId: string | null;
  theme: 'light' | 'dark';
}

export interface AppState {
  houses: House[];
  session: ActiveSession;
}

export interface ToastMessage {
  id: string;
  title: string;
  body: string;
  tone: 'info' | 'quiet' | 'urgent' | 'success';
  createdAt: number;
}
