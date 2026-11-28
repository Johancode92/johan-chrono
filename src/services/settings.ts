import { z } from 'zod';
import { browserStorage, STORAGE_KEYS, type KeyValueStorage } from './storage';

/** Réglages de l'app. `beepVolume` : volume des bips, de 0 à 1 (lu par l'écran de course, lot 3). */
export interface Settings {
  beepVolume: number;
}

export const SETTINGS_VERSION = 1;
export const DEFAULT_SETTINGS: Settings = Object.freeze({ beepVolume: 0.8 });

const settingsSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  beepVolume: z.number().min(0).max(1),
});

/**
 * Lit les réglages. Absents ou illisibles : réglages par défaut, sans rien
 * réécrire (l'original n'est remplacé qu'au prochain réglage choisi).
 */
export function loadSettings(storage: KeyValueStorage | null = browserStorage()): Settings {
  try {
    const raw = storage?.getItem(STORAGE_KEYS.settings);
    if (raw == null) return { ...DEFAULT_SETTINGS };
    const parsed = settingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? { beepVolume: parsed.data.beepVolume } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Enregistre les réglages ; false si le stockage refuse. */
export function saveSettings(
  settings: Settings,
  storage: KeyValueStorage | null = browserStorage(),
): boolean {
  const parsed = settingsSchema.safeParse({ version: SETTINGS_VERSION, ...settings });
  if (!parsed.success || !storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.settings, JSON.stringify(parsed.data));
    return true;
  } catch {
    return false;
  }
}
