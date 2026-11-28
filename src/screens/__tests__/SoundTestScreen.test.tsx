/**
 * La page provisoire « #/sons » (lot 3a) : le banc d'essai que Johan ouvre sur
 * son iPhone pour valider les bips et l'écran allumé.
 *
 * Ce que ces tests protègent :
 *  - chaque bouton de son débloque l'audio dans le geste puis joue le bon son ;
 *  - « 3, 2, 1 puis début » programme trois bips à une seconde d'écart, puis
 *    le début, après avoir annulé ce qui restait ;
 *  - le bouton d'écran allumé demande puis relâche le verrou ;
 *  - l'état du verrou est affiché, refus compris ;
 *  - le type de session audio de l'adresse (`?session=`) s'applique avant
 *    le premier son, un type inconnu est ignoré.
 *
 * Retiré avec la page, quand l'écran de course arrive (lot 3b).
 */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    listeners,
    notify: () => {
      for (const l of listeners) l();
    },
    calls: [] as string[],
    lockStatus: 'off' as string,
    lockError: null as string | null,
  };
});

vi.mock('../../services/sound', () => ({
  AUDIO_SESSION_TYPES: ['playback', 'auto'],
  sound: {
    state: 'running',
    volume: 1,
    sessionType: null,
    unlock: () => {
      mocks.calls.push('unlock');
      return Promise.resolve(true);
    },
    now: () => 10,
    play: (kind: string) => mocks.calls.push(`play:${kind}`),
    schedule: (kind: string, at: number) => mocks.calls.push(`schedule:${kind}@${at.toFixed(1)}`),
    cancelAll: () => mocks.calls.push('cancelAll'),
    setVolume: vi.fn<(v: number) => void>(),
    setSessionType: vi.fn<(t: string) => void>(),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../services/wakeLock', () => ({
  wakeLock: {
    get status() {
      return mocks.lockStatus;
    },
    get error() {
      return mocks.lockError;
    },
    acquire: async () => {
      mocks.calls.push('acquire');
      mocks.lockStatus = 'active';
      mocks.notify();
      return 'active';
    },
    release: async () => {
      mocks.calls.push('release');
      mocks.lockStatus = 'off';
      mocks.notify();
    },
    subscribe: (l: () => void) => {
      mocks.listeners.add(l);
      return () => mocks.listeners.delete(l);
    },
  },
}));

// import APRÈS les vi.mock
import { routes } from '../../routes';
import { sound } from '../../services/sound';

function renderPage(path = '/sons') {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.lockStatus = 'off';
  mocks.lockError = null;
});

describe('Page de test des sons', () => {
  it('s’ouvre sur « #/sons » et se dit provisoire', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Test des sons', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Page provisoire/)).toBeInTheDocument();
  });

  it('un bouton de son débloque l’audio puis joue ce son', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Début de repos' }));

    expect(mocks.calls).toEqual(['unlock', 'play:phaseRest']);
  });

  it('« 3, 2, 1 puis début » annule puis programme 3 bips et le début', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: '3, 2, 1 puis début' }));

    expect(mocks.calls).toEqual([
      'unlock',
      'cancelAll',
      'schedule:countdown@10.3',
      'schedule:countdown@11.3',
      'schedule:countdown@12.3',
      'schedule:phaseStart@13.3',
    ]);
  });

  it('le bouton d’écran allumé demande puis relâche le verrou', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Garder l’écran allumé' }));
    expect(await screen.findByText('Actif, l’écran reste allumé')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Laisser l’écran s’éteindre' }));
    expect(await screen.findByText('Relâché')).toBeInTheDocument();
    expect(mocks.calls).toEqual(['acquire', 'release']);
  });

  it('affiche le refus du navigateur avec son message', () => {
    mocks.lockStatus = 'error';
    mocks.lockError = 'Permission refusée';
    renderPage();

    expect(screen.getByText('Refusé (Permission refusée)')).toBeInTheDocument();
    act(() => mocks.notify());
  });

  it('applique le type de session audio donné dans l’adresse', () => {
    renderPage('/sons?session=auto');

    expect(sound.setSessionType).toHaveBeenCalledWith('auto');
  });

  it('ignore un type de session inconnu', () => {
    renderPage('/sons?session=n-importe-quoi');

    expect(sound.setSessionType).not.toHaveBeenCalled();
  });
});
