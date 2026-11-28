/**
 * Quand l'app installée cherche une nouvelle version (bandeau de mise à jour,
 * src/components/UpdateBanner.tsx).
 *
 * Bug du 04/10/2026 (étape 10) : après un déploiement, Johan n'a pas vu le
 * bandeau, même en fermant puis rouvrant l'app sur l'iPhone. L'app ne
 * cherchait elle-même qu'au bout d'une heure ouverte, et laissait le reste au
 * navigateur : sur l'iPhone, une app installée qui revient du fond ne
 * recharge pas sa page, ses minuteries dorment en arrière-plan, et Safari ne
 * vérifie pas à chaque ouverture. Une recherche explicite
 * (ServiceWorkerRegistration.update) n'est jamais limitée.
 *
 * Ce que ces tests protègent :
 *  - une recherche dès l'ouverture de l'app ;
 *  - une à chaque retour de l'app au premier plan, aucune quand elle passe
 *    en arrière-plan ;
 *  - la recherche toutes les heures, l'app ouverte (Mac).
 *
 * Le navigateur est remplacé à sa frontière : l'enregistrement du service
 * worker (ServiceWorkerRegistration.update) est un faux.
 */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  onRegisteredSW: undefined as
    ((url: string, registration: { update: () => Promise<void> }) => void) | undefined,
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: { onRegisteredSW?: typeof mocks.onRegisteredSW }) => {
    mocks.onRegisteredSW = options.onRegisteredSW;
    return {
      needRefresh: [false, () => {}],
      offlineReady: [false, () => {}],
      updateServiceWorker: vi.fn<(reloadPage?: boolean) => Promise<void>>(),
    };
  },
}));

// import APRÈS les vi.mock
import { UpdateBanner } from '../UpdateBanner';

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Le bandeau affiché, son service worker enregistré : la recherche de version, comptée. */
function registered() {
  const update = vi.fn<() => Promise<void>>(() => Promise.resolve());
  render(<UpdateBanner />);
  mocks.onRegisteredSW?.('/sw.js', { update });
  return update;
}

/** Comme registered(), sans compter la recherche de l'ouverture. */
function registeredAndChecked() {
  const update = registered();
  update.mockClear();
  return update;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  setVisibility('visible');
});

describe('UpdateBanner : recherche d’une nouvelle version', () => {
  it('dès l’ouverture de l’app', () => {
    const update = registered();

    expect(update).toHaveBeenCalledTimes(1);
  });

  it('à chaque retour de l’app au premier plan', () => {
    const update = registeredAndChecked();

    setVisibility('hidden');
    setVisibility('visible');
    setVisibility('hidden');
    setVisibility('visible');

    expect(update).toHaveBeenCalledTimes(2);
  });

  it('aucune quand l’app passe en arrière-plan', () => {
    const update = registeredAndChecked();

    setVisibility('hidden');

    expect(update).not.toHaveBeenCalled();
  });

  it('toutes les heures, l’app ouverte', () => {
    const update = registeredAndChecked();

    vi.advanceTimersByTime(60 * 60 * 1000);

    expect(update).toHaveBeenCalledTimes(1);
  });
});
