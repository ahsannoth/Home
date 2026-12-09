import type { HomebaseRepository } from './repository';
import type { AppState } from '../types/homebase';
import { createSeedState } from './seedData';

const STORAGE_KEY = 'homebase_state_v1';

export class LocalStorageRepository implements HomebaseRepository {
  async loadState(): Promise<AppState> {
    if (typeof window === 'undefined') {
      return createSeedState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedState();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw) as AppState;
      if (!parsed || !Array.isArray(parsed.houses) || parsed.houses.length === 0) {
        const seeded = createSeedState();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return parsed;
    } catch {
      return createSeedState();
    }
  }

  async saveState(state: AppState): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  async resetDemoState(): Promise<AppState> {
    const fresh = createSeedState();
    await this.saveState(fresh);
    return fresh;
  }
}

export const homebaseRepository: HomebaseRepository = new LocalStorageRepository();
