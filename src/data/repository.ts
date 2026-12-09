import type { AppState } from '../types/homebase';

/**
 * Storage-agnostic repository contract.
 * Replace LocalStorageRepository with a Firebase Firestore or Supabase adapter
 * without changing any UI components.
 */
export interface HomebaseRepository {
  loadState(): Promise<AppState>;
  saveState(state: AppState): Promise<void>;
  resetDemoState(): Promise<AppState>;
}
