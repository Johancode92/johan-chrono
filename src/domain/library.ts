import { BUILT_IN_TIMERS } from './builtins';
import { TIMER_FILE_VERSION, timerDefinitionSchema } from './schema';
import type { TimerDefinition } from './types';

/**
 * Lecture du stockage local, tolérante : contrairement à l'import (tout ou
 * rien), un chrono abîmé ne fait pas perdre les autres.
 *  - `missing` : rien d'enregistré (première ouverture) ;
 *  - `partial` : `rejected` contient tels quels les chronos écartés (invalides ou en double) ;
 *  - `unreadable` : rien n'est lisible (pas du JSON, version inconnue, pas de liste).
 */
export type LibraryRead =
  | { status: 'missing' }
  | { status: 'ok'; timers: TimerDefinition[] }
  | { status: 'partial'; timers: TimerDefinition[]; rejected: unknown[] }
  | { status: 'unreadable'; error: string };

const COPY_SUFFIX = ' (copie)';
const MAX_NAME_LENGTH = 60;

export function readLibrary(raw: string | null): LibraryRead {
  if (raw === null) return { status: 'missing' };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'unreadable', error: 'Données illisibles : ce n’est pas du JSON.' };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { status: 'unreadable', error: 'Données illisibles : format inattendu.' };
  }
  const { version, timers } = data as { version?: unknown; timers?: unknown };
  if (version !== TIMER_FILE_VERSION) return { status: 'unreadable', error: 'Version de fichier inconnue.' };
  if (!Array.isArray(timers))
    return { status: 'unreadable', error: 'Données illisibles : pas de liste de chronos.' };

  const kept: TimerDefinition[] = [];
  const rejected: unknown[] = [];
  const ids = new Set<string>();
  for (const item of timers) {
    const parsed = timerDefinitionSchema.safeParse(item);
    if (parsed.success && !ids.has(parsed.data.id)) {
      ids.add(parsed.data.id);
      kept.push(parsed.data);
    } else {
      rejected.push(item);
    }
  }
  return rejected.length ? { status: 'partial', timers: kept, rejected } : { status: 'ok', timers: kept };
}

/** Enregistre un chrono : remplacé à sa place s'il existe, sinon ajouté en bas. */
export function upsertTimer(timers: readonly TimerDefinition[], timer: TimerDefinition): TimerDefinition[] {
  return timers.some((t) => t.id === timer.id)
    ? timers.map((t) => (t.id === timer.id ? timer : t))
    : [...timers, timer];
}

export function removeTimer(timers: readonly TimerDefinition[], id: string): TimerDefinition[] {
  return timers.filter((t) => t.id !== id);
}

/** Copie placée sous l'original, « Nom (copie) » tenant en 60 caractères. */
export function duplicateTimer(
  timers: readonly TimerDefinition[],
  id: string,
  newId: string,
): TimerDefinition[] {
  const index = timers.findIndex((t) => t.id === id);
  const original = timers[index];
  if (!original) return [...timers];
  const name = original.name.slice(0, MAX_NAME_LENGTH - COPY_SUFFIX.length).trimEnd() + COPY_SUFFIX;
  return [...timers.slice(0, index + 1), { ...original, id: newId, name }, ...timers.slice(index + 1)];
}

/** Import « fusionner » : même identifiant remplacé par le fichier, les autres ajoutés en bas. */
export function mergeTimers(
  timers: readonly TimerDefinition[],
  imported: readonly TimerDefinition[],
): TimerDefinition[] {
  return imported.reduce<TimerDefinition[]>(upsertTimer, [...timers]);
}

/** « Remettre les modèles » : recrée en bas les modèles supprimés ; les modèles modifiés restent tels quels. */
export function restoreBuiltIns(timers: readonly TimerDefinition[]): TimerDefinition[] {
  const ids = new Set(timers.map((t) => t.id));
  return [...timers, ...BUILT_IN_TIMERS.filter((t) => !ids.has(t.id))];
}
