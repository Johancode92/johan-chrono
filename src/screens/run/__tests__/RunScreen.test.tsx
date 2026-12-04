/**
 * L'écran de course (`#/course/...`) : un chrono lancé d'un tap, ses commandes,
 * ses bips programmés à l'avance et son résumé de fin.
 *
 * Ce que ces tests protègent :
 *  - « Démarrer » débloque l'audio sur un contexte neuf, applique le volume des
 *    réglages et garde l'écran allumé, dans le geste ; « Recommencer » aussi
 *    (sur iPhone, l'ancien contexte pouvait rester muet après un verrouillage) ;
 *  - lancement demandé par l'éditeur : la course part toute seule, sans
 *    recréer l'audio (déjà fait dans le geste de l'éditeur) ;
 *  - l'affichage suit l'horloge (phase, libellé, chiffre, tour), jamais un
 *    compteur : une image tardive tombe juste ;
 *  - pause (temps figé, bips annulés), reprise, phase suivante ;
 *  - arrêt avec confirmation, puis résumé « Arrêté » et écran relâché ;
 *  - fin naturelle : bip final programmé, résumé « Terminé », écran relâché ;
 *  - AMRAP : la zone de tap compte les tours, le résumé les donne ;
 *  - résumé : « Recommencer » avec un autre nombre de tours (nom compris),
 *    sans repasser par les réglages ; pas de compteur pour un AMRAP ;
 *  - retour au premier plan : bips annulés au fond, aucun bip en retard au retour ;
 *  - sortie de l'écran : silence et écran relâché ;
 *  - son coupé par iOS en pleine course : bandeau après 1,5 s (pas pour une
 *    coupure brève), un tap recrée l'audio et reprogramme les bips.
 *
 * Horloge, images (`requestAnimationFrame`), sons et écran allumé simulés,
 * injectés dans l'écran : le temps n'avance que quand le test le dit.
 */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { BUILT_IN_TIMERS, type TimerDefinition } from '../../../domain';
import { requestAutostart, takeAutostart } from '../autostart';
import type { SoundState } from '../../../services/sound';
import type { RunControllerEnv } from '../runController';
import { RunScreen } from '../RunScreen';

const tabata = BUILT_IN_TIMERS.find((t) => t.id === 'builtin-tabata')!;
const amrap = BUILT_IN_TIMERS.find((t) => t.id === 'builtin-amrap-12')!;

function setup(definition: TimerDefinition) {
  let now = 1_000_000;
  let frames: (() => void)[] = [];
  const soundListeners = new Set<() => void>();
  let soundState: SoundState = 'running';
  const sound = {
    get state() {
      return soundState;
    },
    unlock: vi.fn<(options?: { fresh?: boolean }) => Promise<boolean>>(() => Promise.resolve(true)),
    /** Horloge audio (s) alignée sur l'horloge du test. */
    now: () => now / 1000,
    schedule: vi.fn<(kind: string, at: number) => boolean>(() => true),
    cancelAll: vi.fn<() => void>(),
    setVolume: vi.fn<(volume: number) => void>(),
    subscribe: (l: () => void) => {
      soundListeners.add(l);
      return () => soundListeners.delete(l);
    },
  };
  const wakeLock = {
    acquire: vi.fn<() => Promise<'active'>>(() => Promise.resolve('active')),
    release: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  };
  const env: RunControllerEnv = {
    sound,
    wakeLock,
    volume: () => 0.6,
    now: () => now,
    requestFrame: (cb) => frames.push(cb),
    cancelFrame: () => undefined,
  };
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter>
      <RunScreen definition={definition} env={env} />
    </MemoryRouter>,
  );

  /** Avance l'horloge, puis l'écran prend une image. */
  const advance = (ms: number) =>
    act(() => {
      now += ms;
      const pending = frames;
      frames = [];
      for (const cb of pending) cb();
    });

  /** Bips programmés depuis le dernier appel : [son, dans combien de ms]. */
  let seen = 0;
  const newBeeps = () => {
    const calls = sound.schedule.mock.calls.slice(seen);
    seen = sound.schedule.mock.calls.length;
    return calls.map(([kind, at]) => [kind, Math.round(at * 1000 - now)]);
  };

  /** L'audio change d'état, comme iOS le fait (appel, verrouillage). */
  const setSoundState = (state: SoundState) =>
    act(() => {
      soundState = state;
      for (const l of soundListeners) l();
    });

  return { user, view, sound, wakeLock, advance, newBeeps, setSoundState, now: () => now };
}

const label = () => screen.getByTestId('phase-label').textContent;
const clock = () => screen.getByRole('timer').textContent;

describe('RunScreen', () => {
  it('avant le départ : le nom, la durée et « Démarrer »', () => {
    setup(tabata);
    expect(screen.getByRole('heading', { name: 'Tabata 20/10 × 8' })).toBeInTheDocument();
    expect(screen.getByText('Durée totale : 4:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeInTheDocument();
  });

  it('« Démarrer » débloque l’audio, garde l’écran allumé et lance la préparation', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    expect(t.sound.unlock).toHaveBeenCalledWith({ fresh: true });
    expect(t.wakeLock.acquire).toHaveBeenCalled();
    expect(t.sound.setVolume).toHaveBeenCalledWith(0.6); // volume des réglages
    expect(label()).toBe('PRÉPA');
    expect(clock()).toBe('0:10');
    expect(screen.getByText('Tour 1/8')).toBeInTheDocument();
  });

  it('lancement demandé par l’éditeur : la course part seule, sans recréer l’audio', () => {
    requestAutostart(tabata.id);
    const t = setup(tabata);
    expect(label()).toBe('PRÉPA');
    expect(t.wakeLock.acquire).toHaveBeenCalled();
    expect(t.sound.setVolume).toHaveBeenCalledWith(0.6);
    expect(t.sound.unlock).toHaveBeenCalled();
    expect(t.sound.unlock.mock.calls.some(([options]) => options?.fresh)).toBe(false);
  });

  it('la demande ne sert qu’une fois : l’écran suivant attend « Démarrer »', () => {
    requestAutostart(tabata.id);
    setup(tabata).view.unmount();
    setup(tabata);
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeInTheDocument();
  });

  it('une demande pour un autre chrono ne lance pas celui-ci', () => {
    requestAutostart(amrap.id);
    setup(tabata);
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeInTheDocument();
    expect(takeAutostart(amrap.id)).toBe(true); // toujours en attente (et retirée pour la suite)
  });

  it('l’affichage suit l’horloge, même avec une image tardive', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.advance(400);
    t.advance(12_500); // une seule image en 12,5 s
    expect(label()).toBe('TRAVAIL');
    expect(clock()).toBe('0:18');
    expect(screen.getByText('Reste 3:48')).toBeInTheDocument();
  });

  it('le 3, 2, 1 puis le « go » sont programmés à l’avance, une fois chacun', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    expect(t.newBeeps()).toEqual([]); // début de la préparation muet
    const beeps: (string | number)[][] = [];
    for (let i = 0; i < 70; i++) {
      t.advance(160);
      beeps.push(...t.newBeeps());
    }
    expect(beeps.map(([kind]) => kind)).toEqual(['countdown', 'countdown', 'countdown', 'phaseStart']);
    expect(beeps.every(([, inMs]) => Number(inMs) > 0 && Number(inMs) <= 500)).toBe(true);
  });

  it('pause : temps figé, bips annulés ; reprise : le temps repart', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.advance(3_000);
    t.sound.cancelAll.mockClear();
    await t.user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(t.sound.cancelAll).toHaveBeenCalled();
    expect(screen.getByText('EN PAUSE')).toBeInTheDocument();
    t.advance(60_000);
    expect(clock()).toBe('0:07');
    await t.user.click(screen.getByRole('button', { name: 'Reprendre' }));
    t.advance(2_000);
    expect(clock()).toBe('0:05');
    expect(screen.queryByText('EN PAUSE')).not.toBeInTheDocument();
    // Pause et reprise gardent le même contexte audio : seul le départ en recrée un
    expect(t.sound.unlock.mock.calls.filter(([options]) => options?.fresh)).toHaveLength(1);
  });

  it('phase suivante : le travail commence, avec son « go » tout de suite', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.newBeeps();
    await t.user.click(screen.getByRole('button', { name: 'Suivante' }));
    expect(label()).toBe('TRAVAIL');
    expect(clock()).toBe('0:20');
    expect(t.newBeeps()).toEqual([['phaseStart', 0]]);
  });

  it('arrêt : confirmation, « Continuer » ne change rien, « Oui, arrêter » montre le résumé', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    await t.user.click(screen.getByRole('button', { name: 'Arrêter' }));
    expect(screen.getByRole('alertdialog', { name: /^Arrêter le chrono\s\?$/ })).toBeInTheDocument();
    await t.user.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(label()).toBe('PRÉPA');

    await t.user.click(screen.getByRole('button', { name: 'Arrêter' }));
    await t.user.click(screen.getByRole('button', { name: 'Oui, arrêter' }));
    expect(screen.getByRole('heading', { name: 'Arrêté' })).toBeInTheDocument();
    expect(t.wakeLock.release).toHaveBeenCalled();
    expect(t.newBeeps().some(([kind]) => kind === 'finish')).toBe(false);
  });

  it('fin naturelle : bip final, résumé « Terminé », écran relâché', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.advance(235_000); // une seule image jusqu’à 5 s de la fin
    for (let i = 0; i < 20; i++) t.advance(400);
    expect(t.sound.schedule.mock.calls.filter(([kind]) => kind === 'finish')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Terminé' })).toBeInTheDocument();
    expect(screen.getByText('3:50')).toBeInTheDocument(); // préparation exclue
    expect(t.wakeLock.release).toHaveBeenCalled();
  });

  it('« Recommencer » relance le même chrono', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    await t.user.click(screen.getByRole('button', { name: 'Arrêter' }));
    await t.user.click(screen.getByRole('button', { name: 'Oui, arrêter' }));
    t.sound.unlock.mockClear();
    await t.user.click(screen.getByRole('button', { name: 'Recommencer' }));
    expect(t.sound.unlock).toHaveBeenCalledWith({ fresh: true });
    expect(label()).toBe('PRÉPA');
    expect(clock()).toBe('0:10');
    expect(t.wakeLock.acquire).toHaveBeenCalledTimes(2);
  });

  it('résumé : « Recommencer » avec un autre nombre de tours', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    await t.user.click(screen.getByRole('button', { name: 'Arrêter' }));
    await t.user.click(screen.getByRole('button', { name: 'Oui, arrêter' }));
    expect(screen.getByRole('status', { name: 'Tours' })).toHaveTextContent('8');

    await t.user.click(screen.getByRole('button', { name: 'Tours, moins' }));
    await t.user.click(screen.getByRole('button', { name: 'Tours, moins' }));
    expect(screen.getByText('Tabata 20/10 × 6')).toBeInTheDocument();
    t.sound.unlock.mockClear();
    await t.user.click(screen.getByRole('button', { name: 'Recommencer' }));

    expect(t.sound.unlock).toHaveBeenCalledWith({ fresh: true });
    expect(label()).toBe('PRÉPA');
    expect(screen.getByText('Tour 1/6')).toBeInTheDocument();
    expect(screen.getByText('Reste 3:00')).toBeInTheDocument(); // 10 + 6 × 20 + 5 × 10 s
  });

  it('résumé d’un AMRAP : pas de compteur de tours à régler', async () => {
    setup(amrap);
    await userEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Arrêter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Oui, arrêter' }));
    expect(screen.queryByRole('button', { name: /moins/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recommencer' })).toBeInTheDocument();
  });

  it('AMRAP : la zone de tap compte les tours, le résumé donne les temps intermédiaires', async () => {
    const t = setup(amrap);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    await t.user.click(screen.getByRole('button', { name: 'Suivante' }));
    t.advance(65_000);
    await t.user.click(screen.getByRole('button', { name: 'Ajouter un tour (0)' }));
    t.advance(70_000);
    await t.user.click(screen.getByRole('button', { name: 'Ajouter un tour (1)' }));
    expect(screen.getByTestId('lap-count')).toHaveTextContent('2');

    await t.user.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(screen.getByRole('heading', { name: 'Terminé' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(['11:051:05', '22:151:10']);
  });

  it('au fond : bips annulés ; au retour, aucun bip en retard', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.advance(6_000);
    t.newBeeps();
    t.sound.cancelAll.mockClear();

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(t.sound.cancelAll).toHaveBeenCalled();

    t.advance(20_000); // retour en plein travail (26 s : 16 s de travail passées)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(t.newBeeps().every(([, inMs]) => Number(inMs) >= 0)).toBe(true);
    expect(label()).toBe('TRAVAIL');
    expect(clock()).toBe('0:04');
  });

  it('son coupé en pleine course : bandeau après 1,5 s, pas avant', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.setSoundState('interrupted');
    t.advance(1_000);
    expect(screen.queryByRole('button', { name: /Son coupé/ })).not.toBeInTheDocument();
    t.advance(600);
    expect(screen.getByRole('button', { name: /Son coupé/ })).toBeInTheDocument();
  });

  it('coupure brève (retour du fond) : pas de bandeau', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.setSoundState('suspended');
    t.advance(1_000);
    t.setSoundState('running');
    t.advance(2_000);
    expect(screen.queryByRole('button', { name: /Son coupé/ })).not.toBeInTheDocument();
  });

  it('un tap sur le bandeau recrée l’audio et reprogramme les bips', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.advance(5_000);
    t.setSoundState('interrupted');
    t.advance(2_000);
    t.sound.unlock.mockClear();
    t.sound.cancelAll.mockClear();
    t.newBeeps();

    await t.user.click(screen.getByRole('button', { name: /Son coupé/ }));
    t.setSoundState('running');
    for (let i = 0; i < 4; i++) t.advance(250); // des images normales jusqu'à 8 s

    expect(t.sound.unlock).toHaveBeenCalledWith({ fresh: true });
    expect(t.sound.cancelAll).toHaveBeenCalled();
    // Prépa à 8 s : le « 2 » puis le « 1 » à venir sont reprogrammés
    expect(t.newBeeps().map(([kind]) => kind)).toContain('countdown');
    expect(screen.queryByRole('button', { name: /Son coupé/ })).not.toBeInTheDocument();
    expect(label()).toBe('PRÉPA');
  });

  it('sortie de l’écran : silence et écran relâché', async () => {
    const t = setup(tabata);
    await t.user.click(screen.getByRole('button', { name: 'Démarrer' }));
    t.sound.cancelAll.mockClear();
    t.view.unmount();
    expect(t.sound.cancelAll).toHaveBeenCalled();
    expect(t.wakeLock.release).toHaveBeenCalled();
  });
});
