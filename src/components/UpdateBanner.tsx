import { useRegisterSW } from 'virtual:pwa-register/react';

// L'app installée reste souvent ouverte (Mac) : on cherche une nouvelle version toutes les heures.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Cherche une nouvelle version dès l'ouverture, à chaque retour au premier
 * plan, et toutes les heures. Le navigateur ne suffit pas : sur l'iPhone,
 * l'app installée revient du fond sans recharger sa page, ses minuteries
 * dorment en arrière-plan, et Safari ne vérifie pas à chaque ouverture (un
 * déploiement du soir n'arrivait pas, bug du 04/10/2026). Une recherche
 * explicite n'est jamais limitée.
 */
function watchForUpdates(registration: ServiceWorkerRegistration) {
  const check = () => void registration.update();
  check();
  setInterval(check, UPDATE_CHECK_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}

/**
 * Bandeau « Nouvelle version disponible ». La mise à jour n'est jamais
 * imposée : Johan peut être en pleine saisie, il choisit le moment.
 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) watchForUpdates(registration);
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 px-3 pt-safe print:hidden">
      <div className="mx-auto mt-2 flex max-w-md items-center gap-3 rounded-lg border border-ink bg-paper-raised py-2 pr-2 pl-4">
        <output className="flex-1 text-sm font-medium">Nouvelle version disponible</output>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-touch rounded-md bg-ink px-4 text-sm font-medium text-paper"
        >
          Mettre à jour
        </button>
      </div>
    </div>
  );
}
