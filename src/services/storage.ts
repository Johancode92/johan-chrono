/**
 * Accès au stockage local de l'appareil. Toutes les clés de l'app vivent ici.
 *
 * Format (version 1) :
 *  - `johan-chrono:timers` : fichier de chronos `{ "version": 1, "timers": [...] }`,
 *    le même format que l'export (`serializeTimerFile` du domaine) ;
 *  - `johan-chrono:settings` : réglages `{ "version": 1, "beepVolume": 0..1 }` ;
 *  - `johan-chrono:quarantine:<date ISO>` : données illisibles mises de côté,
 *    `{ "savedAt": ISO, "reason": texte, "raw": texte d'origine }`.
 */
export const STORAGE_KEYS = {
  timers: 'johan-chrono:timers',
  settings: 'johan-chrono:settings',
  quarantinePrefix: 'johan-chrono:quarantine:',
} as const;

/** Ce dont les services ont besoin du stockage (localStorage, ou un double en test). */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** Le stockage local, ou null s'il est inaccessible (navigation privée stricte, réglage du navigateur). */
export function browserStorage(): KeyValueStorage | null {
  try {
    const storage = globalThis.localStorage;
    storage.getItem(STORAGE_KEYS.timers);
    return storage;
  } catch {
    return null;
  }
}
