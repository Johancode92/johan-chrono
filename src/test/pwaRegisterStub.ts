import { useState } from 'react';

/**
 * Bouchon de `virtual:pwa-register/react` pour Vitest (alias dans
 * vitest.config.ts) : le module n'existe qu'au build, via vite-plugin-pwa.
 * Par défaut, aucune mise à jour en attente ; un test qui en a besoin le
 * remplace par vi.mock.
 */
export function useRegisterSW() {
  const needRefresh = useState(false);
  const offlineReady = useState(false);
  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: async (_reloadPage?: boolean) => {},
  };
}
