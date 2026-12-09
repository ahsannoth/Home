import type { AppState } from '../types/homebase';
import { toDateKey } from '../utils/houseLogic';

function offsetDaysKey(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toDateKey(d);
}

/**
 * Generates a crisp inline SVG receipt preview DataURL so the demo paid grocery item
 * demonstrates real receipt viewing out of the box.
 */
function buildSampleReceiptDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 320 400">
    <rect width="320" height="400" fill="#FAFAF8"/>
    <rect x="16" y="16" width="288" height="368" fill="#FFFFFF" stroke="#E2E5E1" stroke-width="1.5" rx="8"/>
    <text x="160" y="54" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#1F2937">GREENWOOD MARKET</text>
    <text x="160" y="74" text-anchor="middle" font-family="monospace" font-size="11" fill="#6B7280">MAPLE ST · RECEIPT #4819</text>
    <line x1="36" y1="92" x2="284" y2="92" stroke="#E5E7EB" stroke-dasharray="4 4"/>
    <text x="36" y="122" font-family="monospace" font-size="12" fill="#374151">1x Whole Bean Coffee</text>
    <text x="284" y="122" text-anchor="end" font-family="monospace" font-size="12" fill="#111827">$14.50</text>
    <text x="36" y="150" font-family="monospace" font-size="12" fill="#374151">2x Oat Barista Milk</text>
    <text x="284" y="150" text-anchor="end" font-family="monospace" font-size="12" fill="#111827">$8.90</text>
    <text x="36" y="178" font-family="monospace" font-size="12" fill="#374151">1x Dish Soap Refill</text>
    <text x="284" y="178" text-anchor="end" font-family="monospace" font-size="12" fill="#111827">$4.60</text>
    <line x1="36" y1="210" x2="284" y2="210" stroke="#E5E7EB" stroke-dasharray="4 4"/>
    <text x="36" y="242" font-family="sans-serif" font-size="14" font-weight="700" fill="#111827">TOTAL PAID</text>
    <text x="284" y="242" text-anchor="end" font-family="monospace" font-size="15" font-weight="700" fill="#2B5B4E">$28.00</text>
    <text x="160" y="340" text-anchor="middle" font-family="monospace" font-size="11" fill="#9CA3AF">Thank you for shopping local</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createSeedState(now: number = Date.now()): AppState {
  const twoHoursAgo = now - 2 * 60 * 60 * 1000;
  const threeHoursAgo = now - 3 * 60 * 60 * 1000;
  const yesterday = now - 22 * 60 * 60 * 1000;

  return {
    session: {
      activeHouseId: 'house-maple',
      activeMemberId: 'm-maya',
      isGuestSession: false,
      guestHouseId: null,
      theme: 'light',
    },
    houses: [
      {
        id: 'house-maple',
        name: 'Maple Street Flat',
        subtitle: '4 flatmates · Apt 3B',
        houseType: 'flatmates',
        guestCode: 'MAPLE-742',
        wifiName: 'Maple3B_Home',
        wifiPassword: 'cedar-kettle-48',
        houseRules: [
          'Keep common hallway shoes neatly on the rack.',
          'Quiet voice & headphones after 10:30 PM on weeknights.',
          'Rinse pans and wipe the stove right after cooking.',
          'Label personal leftovers in the fridge with tape.',
        ],
        quietHours: {
          enabled: true,
          start: '22:30',
          end: '07:00',
        },
        enabledModules: {
          sleepQuiet: true,
          complaints: true,
          tasks: true,
          groceries: true,
        },
        members: [
          {
            id: 'm-maya',
            name: 'Maya',
            role: 'admin',
            initials: 'MA',
            avatarBg: '#2B5B4E',
            sleepStatus: 'awake',
            sleepStartedAt: null,
            autoAwakeHours: 8,
            mood: {
              emoji: '☕',
              text: 'Heads-down on work until 4pm',
              updatedAt: threeHoursAgo,
            },
          },
          {
            id: 'm-sam',
            name: 'Sam',
            role: 'member',
            initials: 'SA',
            avatarBg: '#4A6FA5',
            sleepStatus: 'sleeping',
            sleepStartedAt: twoHoursAgo,
            autoAwakeHours: 8,
            mood: {
              emoji: '🌙',
              text: 'Night shift recovery — please keep hallway soft',
              updatedAt: twoHoursAgo,
            },
          },
          {
            id: 'm-leo',
            name: 'Leo',
            role: 'member',
            initials: 'LE',
            avatarBg: '#B4654A',
            sleepStatus: 'awake',
            sleepStartedAt: null,
            autoAwakeHours: 8,
            mood: {
              emoji: '🍳',
              text: 'Cooking extra pasta tonight if anyone wants some',
              updatedAt: threeHoursAgo,
            },
          },
          {
            id: 'm-priya',
            name: 'Priya',
            role: 'member',
            initials: 'PR',
            avatarBg: '#7C5C8A',
            sleepStatus: 'awake',
            sleepStartedAt: null,
            autoAwakeHours: 9,
            mood: null,
          },
        ],
        disturbances: [],
        plannedWork: [
          {
            id: 'pw-1',
            title: 'Plumber inspecting kitchen sink',
            date: offsetDaysKey(2),
            timeRange: '10:00 AM – 12:00 PM',
            details: 'Water under the kitchen sink will be shut off briefly for 20 minutes.',
            createdById: 'm-maya',
            createdAt: yesterday,
          },
        ],
        complaints: [
          {
            id: 'cmp-1',
            title: 'Blender used around midnight',
            description:
              'Someone blended a smoothie near 11:50 PM last night while quiet hours were active. Could we prep smoothies earlier in the evening?',
            category: 'sleep',
            authorId: 'm-sam',
            isAnonymous: true,
            visibility: 'house',
            status: 'acknowledged',
            createdAt: yesterday,
            reportedBy: [],
            comments: [
              {
                id: 'cmt-1',
                authorId: 'm-leo',
                isAnonymous: false,
                text: 'My bad — lost track of time after the gym. Won’t happen after 10pm again!',
                createdAt: threeHoursAgo,
                reportedBy: [],
              },
            ],
          },
        ],
        tasks: [
          {
            id: 'task-1',
            title: 'Take out recycling & glass bins',
            category: 'cleaning',
            priority: 'high',
            assigneeId: 'm-leo',
            dueDate: offsetDaysKey(-1), // Overdue
            status: 'todo',
            recurrence: 'weekly',
            isUrgentQuickAlert: false,
            createdById: 'm-maya',
            createdAt: yesterday,
          },
          {
            id: 'task-2',
            title: 'Wipe down bathroom vanity & mirror',
            category: 'cleaning',
            priority: 'normal',
            assigneeId: 'm-priya',
            dueDate: offsetDaysKey(-2), // Overdue
            status: 'in_progress',
            recurrence: 'weekly',
            isUrgentQuickAlert: false,
            createdById: 'm-maya',
            createdAt: yesterday,
          },
          {
            id: 'task-3',
            title: 'Shared Thursday dinner (veggie stir-fry)',
            category: 'cooking',
            priority: 'normal',
            assigneeId: 'm-maya',
            dueDate: offsetDaysKey(1),
            status: 'todo',
            recurrence: 'weekly',
            isUrgentQuickAlert: false,
            createdById: 'm-maya',
            createdAt: threeHoursAgo,
          },
        ],
        groceries: [
          {
            id: 'groc-1',
            name: 'Coffee & Oat milk bundle',
            quantity: '3 items',
            addedById: 'm-sam',
            checked: true,
            pricePaid: 28.0,
            paidById: 'm-maya',
            receiptImage: buildSampleReceiptDataUrl(),
            receiptNote: 'Greenwood Market run',
            checkedAt: yesterday,
            settled: false,
          },
          {
            id: 'groc-2',
            name: 'Olive oil (cooking)',
            quantity: '1 bottle',
            addedById: 'm-leo',
            checked: false,
            pricePaid: null,
            paidById: null,
            receiptImage: null,
            receiptNote: '',
            checkedAt: null,
            settled: false,
          },
          {
            id: 'groc-3',
            name: 'Paper towels',
            quantity: '4-pack',
            addedById: 'm-priya',
            checked: false,
            pricePaid: null,
            paidById: null,
            receiptImage: null,
            receiptNote: '',
            checkedAt: null,
            settled: false,
          },
          {
            id: 'groc-4',
            name: 'Fresh garlic & scallions',
            quantity: '1 bunch each',
            addedById: 'm-maya',
            checked: false,
            pricePaid: null,
            paidById: null,
            receiptImage: null,
            receiptNote: '',
            checkedAt: null,
            settled: false,
          },
        ],
        announcements: [
          {
            id: 'ann-1',
            title: 'Monthly utility bill & sink inspection',
            body: 'Plumber arrives Friday morning between 10am and 12pm. Also, electricity came in $14 lower this month — nice job keeping the hallway radiator turned down!',
            authorId: 'm-maya',
            pinned: true,
            createdAt: yesterday,
            comments: [
              {
                id: 'acmt-1',
                authorId: 'm-priya',
                isAnonymous: false,
                text: 'Awesome news on the electric bill!',
                createdAt: threeHoursAgo,
                reportedBy: [],
              },
            ],
          },
        ],
        pantryIngredients: ['pasta', 'garlic', 'eggs', 'spinach', 'canned tomatoes', 'rice', 'soy sauce'],
        anonymousPostTimestamps: {},
      },
      {
        id: 'house-willow',
        name: 'Willow Creek Cottage',
        subtitle: 'Guest & family retreat · Cabin 2',
        houseType: 'host',
        guestCode: 'WILLOW-19',
        wifiName: 'WillowCottage_5G',
        wifiPassword: 'pinecone-2026',
        houseRules: [
          'Lock the porch sliding door when heading out.',
          'Please put used towels in the hallway wicker basket at checkout.',
          'No outdoor firepit after 11:00 PM.',
        ],
        quietHours: {
          enabled: true,
          start: '23:00',
          end: '07:30',
        },
        enabledModules: {
          sleepQuiet: true,
          complaints: true,
          tasks: true,
          groceries: false,
        },
        members: [
          {
            id: 'm-maya-w',
            name: 'Maya',
            role: 'admin',
            initials: 'MA',
            avatarBg: '#2B5B4E',
            sleepStatus: 'awake',
            sleepStartedAt: null,
            autoAwakeHours: 8,
            mood: {
              emoji: '🌲',
              text: 'Prepping cabin for weekend check-in',
              updatedAt: threeHoursAgo,
            },
          },
          {
            id: 'm-elena',
            name: 'Elena',
            role: 'member',
            initials: 'EL',
            avatarBg: '#5C7A67',
            sleepStatus: 'awake',
            sleepStartedAt: null,
            autoAwakeHours: 8,
            mood: null,
          },
        ],
        disturbances: [],
        plannedWork: [
          {
            id: 'pw-w1',
            title: 'Chimney sweep & wood delivery',
            date: offsetDaysKey(3),
            timeRange: '1:00 PM – 2:30 PM',
            details: 'Stacking half a cord of seasoned oak by the side porch.',
            createdById: 'm-maya-w',
            createdAt: yesterday,
          },
        ],
        complaints: [],
        tasks: [
          {
            id: 'tw-1',
            title: 'Restock welcome tea & coffee jar',
            category: 'general',
            priority: 'normal',
            assigneeId: 'm-elena',
            dueDate: offsetDaysKey(1),
            status: 'todo',
            recurrence: 'once',
            isUrgentQuickAlert: false,
            createdById: 'm-maya-w',
            createdAt: threeHoursAgo,
          },
        ],
        groceries: [],
        announcements: [
          {
            id: 'ann-w1',
            title: 'Welcome to Willow Creek Cottage',
            body: 'Extra blankets are in the cedar chest at the foot of the bed, and firewood is dry under the porch awning. Reach out anytime if you need anything!',
            authorId: 'm-maya-w',
            pinned: true,
            createdAt: yesterday,
            comments: [],
          },
        ],
        pantryIngredients: ['oats', 'honey', 'coffee', 'eggs'],
        anonymousPostTimestamps: {},
      },
    ],
  };
}
