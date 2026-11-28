import { BUILT_IN_TIMERS, type TimerDefinition } from '../../domain';
import { getLibraryStore } from '../../services/library';

/** Le chrono enregistré à lancer, par son identifiant ; `null` s'il n'existe pas (ou plus). */
export function loadTimer(id: string): TimerDefinition | null {
  return getLibraryStore().find(id) ?? null;
}

/** Un modèle fourni par sa position (`#/course/modele/:index`), pour essayer sans le lot 2. */
export function loadBuiltInTimer(index: string): TimerDefinition | null {
  if (!/^\d+$/.test(index)) return null;
  return BUILT_IN_TIMERS[Number(index)] ?? null;
}
