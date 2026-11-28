import { BUILT_IN_TIMERS, type TimerDefinition } from '../../domain';

/**
 * Le chrono à lancer, par son identifiant ; `null` s'il n'existe pas.
 *
 * Provisoire (lot 3b) : lit les modèles fournis du domaine. À la fusion avec
 * le lot 2, le corps devient `return getLibraryStore().find(id) ?? null;`
 * (`src/services/library.ts`), sans rien changer d'autre.
 */
export function loadTimer(id: string): TimerDefinition | null {
  return BUILT_IN_TIMERS.find((timer) => timer.id === id) ?? null;
}

/** Un modèle fourni par sa position (`#/course/modele/:index`), pour essayer sans le lot 2. */
export function loadBuiltInTimer(index: string): TimerDefinition | null {
  if (!/^\d+$/.test(index)) return null;
  return BUILT_IN_TIMERS[Number(index)] ?? null;
}
