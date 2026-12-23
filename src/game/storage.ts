import type { SaveData } from './types';

const STORAGE_KEY = 'perfect_slice_save_v1';

const DEFAULT_SAVE: SaveData = {
  highestUnlocked: 1,
  coins: 60,
  muted: false,
  levels: {},
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highestUnlocked:
        typeof parsed.highestUnlocked === 'number' && parsed.highestUnlocked >= 1
          ? parsed.highestUnlocked
          : 1,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 60,
      muted: Boolean(parsed.muted),
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
    };
  } catch {
    return { ...DEFAULT_SAVE, levels: {} };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function getTotalStars(data: SaveData): number {
  let total = 0;
  for (const key of Object.keys(data.levels)) {
    total += data.levels[Number(key)]?.stars ?? 0;
  }
  return total;
}
