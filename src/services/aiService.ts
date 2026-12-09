export interface ChoreRotationSuggestion {
  summary: string;
  assignments: Array<{
    title: string;
    category: 'cleaning' | 'cooking' | 'general';
    assigneeId: string;
    assigneeName: string;
    scheduleNote: string;
    recurrence: 'daily' | 'weekly' | 'once';
  }>;
}

export interface CookMealSuggestion {
  name: string;
  prepMinutes: number;
  description: string;
  usesIngredients: string[];
  missingBasics: string[];
}

export interface GrocerySuggestion {
  name: string;
  quantity: string;
  reason: string;
}

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export function fetchChoreRotation(payload: {
  houseName: string;
  members: Array<{ id: string; name: string }>;
  tasks: Array<{ title: string; category: string; assigneeId: string; status: string; recurrence: string }>;
}): Promise<ChoreRotationSuggestion> {
  return postJson<ChoreRotationSuggestion>('/api/ai/chore-rotation', payload);
}

export function fetchCookSuggestions(payload: {
  ingredients: string[];
  servings?: number;
  dietaryNotes?: string;
}): Promise<{ meals: CookMealSuggestion[] }> {
  return postJson<{ meals: CookMealSuggestion[] }>('/api/ai/cook-suggestion', payload);
}

export function fetchGrocerySuggestions(payload: {
  currentItems: string[];
  pastItems: string[];
  householdSize?: number;
}): Promise<{ suggestions: GrocerySuggestion[] }> {
  return postJson<{ suggestions: GrocerySuggestion[] }>('/api/ai/grocery-suggestions', payload);
}
