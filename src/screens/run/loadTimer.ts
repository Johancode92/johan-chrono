import { BUILT_IN_TIMERS, type TimerDefinition } from '../../domain';
import { getLibraryStore, type LibraryStore } from '../../services/library';

/**
 * Le chrono enregistré à lancer, par son identifiant ; `null` s'il n'existe
 * pas (ou plus). `store` : la bibliothèque des écrans (celle de l'éditeur).
 */
export function loadTimer(id: string, store: LibraryStore = getLibraryStore()): TimerDefinition | null {
  return store.find(id) ?? null;
}

/** Un modèle fourni par sa position (`#/course/modele/:index`), pour essayer sans le lot 2. */
export function loadBuiltInTimer(index: string): TimerDefinition | null {
  if (!/^\d+$/.test(index)) return null;
  return BUILT_IN_TIMERS[Number(index)] ?? null;
}
