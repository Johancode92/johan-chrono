import { createContext, useContext, useSyncExternalStore } from 'react';
import { getLibraryStore, type LibraryState, type LibraryStore } from './library';

/** Bibliothèque fournie aux écrans ; par défaut celle de l'app (les tests en donnent une neuve). */
export const LibraryContext = createContext<LibraryStore | null>(null);

export function useLibraryStore(): LibraryStore {
  return useContext(LibraryContext) ?? getLibraryStore();
}

/** La bibliothèque et son état courant, mis à jour à chaque écriture. */
export function useLibrary(): [LibraryState, LibraryStore] {
  const store = useLibraryStore();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return [state, store];
}
