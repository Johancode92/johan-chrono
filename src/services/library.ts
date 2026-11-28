import {
  BUILT_IN_TIMERS,
  duplicateTimer,
  mergeTimers,
  readLibrary,
  removeTimer,
  restoreBuiltIns,
  serializeTimerFile,
  upsertTimer,
  type TimerDefinition,
} from '../domain';
import { browserStorage, STORAGE_KEYS, type KeyValueStorage } from './storage';

/** Données illisibles mises de côté : jamais effacées sans l'accord de Johan. */
export interface QuarantineEntry {
  key: string;
  savedAt: string;
  reason: string;
  raw: string;
}

export interface LibraryState {
  timers: readonly TimerDefinition[];
  quarantine: readonly QuarantineEntry[];
  /** Problème de stockage à signaler (lecture ou écriture impossible). */
  error: string | null;
}

export type ImportMode = 'merge' | 'replace';

export interface LibraryStore {
  getSnapshot(): LibraryState;
  subscribe(listener: () => void): () => void;
  find(id: string): TimerDefinition | undefined;
  /** Les écritures rendent false si le stockage a refusé (rien n'est changé). */
  save(timer: TimerDefinition): boolean;
  remove(id: string): boolean;
  duplicate(id: string): boolean;
  importTimers(timers: readonly TimerDefinition[], mode: ImportMode): boolean;
  /** Rend le nombre de modèles recréés, ou null si l'écriture a échoué. */
  restoreBuiltIns(): number | null;
  deleteQuarantine(key: string): boolean;
  /** Un identifiant neuf (nouveau chrono). */
  newId(): string;
}

export interface LibraryDeps {
  storage: KeyValueStorage | null;
  newId: () => string;
  now: () => Date;
}

const UNAVAILABLE = 'Stockage indisponible : tes chronos ne seront pas gardés à la fermeture de l’app.';
const WRITE_FAILED = 'Enregistrement impossible : le stockage de l’appareil a refusé.';

/** Identifiant neuf. `randomUUID` n'existe qu'en contexte sécurisé (pas sur un serveur de dev en réseau local). */
export function randomId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
}

function readQuarantine(storage: KeyValueStorage): QuarantineEntry[] {
  const entries: QuarantineEntry[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(STORAGE_KEYS.quarantinePrefix)) continue;
    const text = storage.getItem(key) ?? '';
    try {
      const { savedAt, reason, raw } = JSON.parse(text) as Partial<QuarantineEntry>;
      if (typeof raw === 'string') {
        entries.push({ key, savedAt: String(savedAt ?? ''), reason: String(reason ?? ''), raw });
        continue;
      }
    } catch {
      // entrée elle-même abîmée : on la montre telle quelle
    }
    entries.push({
      key,
      savedAt: key.slice(STORAGE_KEYS.quarantinePrefix.length),
      reason: 'Données abîmées',
      raw: text,
    });
  }
  return entries.toSorted((a, b) => a.savedAt.localeCompare(b.savedAt));
}

/**
 * La bibliothèque des chronos, gardée dans le stockage local. À la création :
 *  - rien d'enregistré : les 7 modèles sont installés ;
 *  - chronos abîmés : le texte d'origine est mis de côté, les lisibles gardés ;
 *  - tout illisible : mis de côté, liste vide ;
 *  - si la mise de côté échoue, rien n'est réécrit : l'original reste en place.
 */
export function createLibraryStore(deps: LibraryDeps): LibraryStore {
  const { storage } = deps;
  const listeners = new Set<() => void>();
  let state: LibraryState = load();

  function set(next: Partial<LibraryState>) {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  }

  function write(timers: readonly TimerDefinition[]): boolean {
    if (!storage) return true; // mémoire seule, déjà signalé
    try {
      storage.setItem(STORAGE_KEYS.timers, serializeTimerFile(timers));
      return true;
    } catch {
      return false;
    }
  }

  function putAside(raw: string, reason: string): boolean {
    if (!storage) return false;
    const savedAt = deps.now().toISOString();
    let key = STORAGE_KEYS.quarantinePrefix + savedAt;
    for (let n = 2; storage.getItem(key) !== null; n++)
      key = `${STORAGE_KEYS.quarantinePrefix}${savedAt}-${n}`;
    try {
      storage.setItem(key, JSON.stringify({ savedAt, reason, raw }));
      return true;
    } catch {
      return false;
    }
  }

  function load(): LibraryState {
    if (!storage) return { timers: [...BUILT_IN_TIMERS], quarantine: [], error: UNAVAILABLE };
    const raw = storage.getItem(STORAGE_KEYS.timers);
    const read = readLibrary(raw);
    let timers: TimerDefinition[] = [];
    let error: string | null = null;

    if (read.status === 'missing') {
      timers = [...BUILT_IN_TIMERS];
      if (!write(timers)) error = WRITE_FAILED;
    } else if (read.status === 'ok') {
      timers = read.timers;
    } else if (raw !== null) {
      const reason =
        read.status === 'partial'
          ? `${read.rejected.length} chrono${read.rejected.length > 1 ? 's' : ''} illisible${read.rejected.length > 1 ? 's' : ''}`
          : read.error;
      timers = read.status === 'partial' ? read.timers : [];
      if (!putAside(raw, reason) || !write(timers)) {
        error =
          'Des données abîmées n’ont pas pu être mises de côté : elles restent en place, sans modification.';
      }
    }
    return { timers, quarantine: readQuarantine(storage), error };
  }

  function commit(timers: TimerDefinition[]): boolean {
    if (!write(timers)) {
      set({ error: WRITE_FAILED });
      return false;
    }
    set({ timers, error: storage ? null : UNAVAILABLE });
    return true;
  }

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    find: (id) => state.timers.find((t) => t.id === id),
    save: (timer) => commit(upsertTimer(state.timers, timer)),
    remove: (id) => commit(removeTimer(state.timers, id)),
    duplicate: (id) => commit(duplicateTimer(state.timers, id, deps.newId())),
    importTimers: (timers, mode) =>
      commit(mode === 'replace' ? [...timers] : mergeTimers(state.timers, timers)),
    restoreBuiltIns() {
      const before = state.timers.length;
      const next = restoreBuiltIns(state.timers);
      return commit(next) ? next.length - before : null;
    },
    deleteQuarantine(key) {
      if (!storage) return false;
      try {
        storage.removeItem(key);
      } catch {
        return false;
      }
      set({ quarantine: readQuarantine(storage) });
      return true;
    },
    newId: deps.newId,
  };
}

let defaultStore: LibraryStore | null = null;

/** La bibliothèque de l'app (créée à la première lecture). */
export function getLibraryStore(): LibraryStore {
  defaultStore ??= createLibraryStore({ storage: browserStorage(), newId: randomId, now: () => new Date() });
  return defaultStore;
}
