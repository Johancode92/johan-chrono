/**
 * Les bips du chrono, synthétisés en Web Audio (aucun fichier audio). Le moteur
 * dit quand sonner ; ce service programme les bips à l'avance sur l'horloge
 * audio, pour qu'ils tombent pile même si l'écran rame.
 *
 * Ce que ces tests protègent :
 *  - rien ne sonne ni ne plante avant le déblocage (premier geste) ;
 *  - le déblocage crée le contexte dans le geste, passe la session audio en
 *    « ambient » quand l'API existe (validé sur iPhone : par-dessus la musique,
 *    et même en mode silencieux) ;
 *  - sans Web Audio, un état lisible (« unavailable »), jamais d'exception ;
 *  - les bips partent à l'heure audio demandée, dans l'ordre, et chaque son a
 *    sa propre signature (on les distingue à l'oreille) ;
 *  - l'annulation coupe tous les bips encore à venir (pause, saut de phase) ;
 *  - le volume (borné entre 0 et 1) s'applique avant et après le déblocage ;
 *  - le contexte se reprend au retour au premier plan, y compris depuis l'état
 *    « interrupted » de Safari ;
 *  - un déblocage « neuf » (départ d'une course) remplace le contexte par un
 *    contexte créé dans le geste : sur iPhone, après un verrouillage entre deux
 *    chronos, l'ancien pouvait rester muet (bug du 04/12/2026).
 *
 * Import du vrai module ; seul le navigateur (AudioContext) est simulé.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUND_KINDS, createSoundPlayer, type SoundKind } from '../sound';
import { FakeAudioContext, resetFakeAudio, setVisibility } from './fakeAudio';

function ctx() {
  const c = FakeAudioContext.instances[0];
  if (!c) throw new Error('aucun contexte audio créé');
  return c;
}

function setup(options: { audioSession?: { type: string } | null; noAudio?: boolean } = {}) {
  const nav = { audioSession: options.audioSession ?? undefined } as unknown as Navigator;
  const player = createSoundPlayer({
    createContext: options.noAudio ? () => null : () => new FakeAudioContext() as unknown as AudioContext,
    navigator: nav,
  });
  return { player, nav };
}

/** Ce qu'on entend d'un son : fréquence, départ relatif et durée de chaque note. */
function signature(kind: SoundKind) {
  resetFakeAudio();
  const { player } = setup();
  void player.unlock();
  player.schedule(kind, 10);
  return ctx()
    .beepOscillators()
    .map(
      (o) =>
        `${o.type}:${o.frequency.value}@${(o.startedAt ?? 0) - 10}+${(o.stoppedAt ?? 0) - (o.startedAt ?? 0)}`,
    )
    .join(' ');
}

beforeEach(() => {
  resetFakeAudio();
  setVisibility('visible');
});

afterEach(() => {
  setVisibility('visible');
});

describe('avant le déblocage', () => {
  it('ne crée aucun contexte audio et ne sonne pas', () => {
    const { player } = setup();

    expect(player.state).toBe('locked');
    expect(player.schedule('countdown', 1)).toBe(false);
    expect(player.play('finish')).toBe(false);
    expect(() => player.cancelAll()).not.toThrow();
    expect(FakeAudioContext.instances).toHaveLength(0);
  });

  it('now() vaut 0 tant que l’audio est bloqué', () => {
    const { player } = setup();

    expect(player.now()).toBe(0);
  });
});

describe('déblocage au premier geste', () => {
  it('crée le contexte, le reprend et joue un son silencieux dans le geste', async () => {
    const { player } = setup();

    const unlocked = player.unlock();

    // Tout ce qui compte pour iOS se fait avant le premier await
    expect(ctx().resume).toHaveBeenCalledTimes(1);
    expect(ctx().bufferSources).toHaveLength(1);
    expect(ctx().bufferSources[0]?.start).toHaveBeenCalled();
    await expect(unlocked).resolves.toBe(true);
    expect(player.state).toBe('running');
  });

  it('passe la session audio en « ambient » quand l’API existe', async () => {
    const audioSession = { type: 'auto' };
    const { player } = setup({ audioSession });

    await player.unlock();

    expect(audioSession.type).toBe('ambient');
    expect(player.sessionType).toBe('ambient');
  });

  it('sans API de session audio, débloque quand même', async () => {
    const { player } = setup({ audioSession: null });

    await expect(player.unlock()).resolves.toBe(true);
    expect(player.sessionType).toBeNull();
  });

  it('un deuxième déblocage réutilise le même contexte', async () => {
    const { player } = setup();

    await player.unlock();
    await player.unlock();

    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it('sans Web Audio : état « unavailable », aucune exception', async () => {
    const { player } = setup({ noAudio: true });

    await expect(player.unlock()).resolves.toBe(false);
    expect(player.state).toBe('unavailable');
    expect(player.schedule('countdown', 1)).toBe(false);
  });

  it('si le navigateur refuse la reprise, l’état le dit', async () => {
    FakeAudioContext.stateAfterResume = 'suspended';
    const { player } = setup();

    await expect(player.unlock()).resolves.toBe(false);
    expect(player.state).toBe('suspended');
  });
});

describe('programmation des bips', () => {
  it('chaque son a sa propre signature', () => {
    const signatures = SOUND_KINDS.map(signature);

    expect(new Set(signatures).size).toBe(SOUND_KINDS.length);
    for (const s of signatures) expect(s).not.toBe('');
  });

  it('les cinq sons attendus existent', () => {
    expect([...SOUND_KINDS].toSorted()).toEqual([
      'countdown',
      'finish',
      'phaseRest',
      'phaseStart',
      'warning',
    ]);
  });

  it('le bip part à l’heure audio demandée et s’arrête après', async () => {
    const { player } = setup();
    await player.unlock();

    expect(player.schedule('countdown', 12.5)).toBe(true);

    const [osc] = ctx().beepOscillators();
    expect(osc?.startedAt).toBe(12.5);
    expect(osc?.stoppedAt).toBeGreaterThan(12.5);
  });

  it('un 3-2-1 puis début programmés d’avance partent dans l’ordre', async () => {
    const { player } = setup();
    await player.unlock();

    player.schedule('phaseStart', 4);
    player.schedule('countdown', 1);
    player.schedule('countdown', 3);
    player.schedule('countdown', 2);

    const starts = ctx()
      .beepOscillators()
      .map((o) => o.startedAt)
      .toSorted((a, b) => (a ?? 0) - (b ?? 0));
    expect(starts[0]).toBe(1);
    expect(starts[1]).toBe(2);
    expect(starts[2]).toBe(3);
    expect(starts.at(-1)).toBeGreaterThanOrEqual(4);
  });

  it('une heure déjà passée sonne tout de suite, jamais dans le passé', async () => {
    const { player } = setup();
    await player.unlock();
    ctx().currentTime = 20;

    player.schedule('countdown', 19);

    expect(ctx().beepOscillators()[0]?.startedAt).toBe(20);
  });

  it('play() sonne maintenant', async () => {
    const { player } = setup();
    await player.unlock();
    ctx().currentTime = 7;

    player.play('warning');

    expect(ctx().beepOscillators()[0]?.startedAt).toBe(7);
  });

  it('now() donne l’heure de l’horloge audio', async () => {
    const { player } = setup();
    await player.unlock();
    ctx().currentTime = 3.25;

    expect(player.now()).toBe(3.25);
  });
});

describe('annulation (pause, saut de phase)', () => {
  it('coupe tous les bips encore à venir', async () => {
    const { player } = setup();
    await player.unlock();
    player.schedule('countdown', 1);
    player.schedule('countdown', 2);
    player.schedule('finish', 3);

    player.cancelAll();

    const beeps = ctx().beepOscillators();
    expect(beeps.length).toBeGreaterThan(2);
    for (const osc of beeps) {
      expect(osc.cancelled).toBe(true);
      expect(osc.disconnect).toHaveBeenCalled();
    }
  });

  it('un bip déjà joué jusqu’au bout n’est plus touché', async () => {
    const { player } = setup();
    await player.unlock();
    player.schedule('countdown', 1);
    const [played] = ctx().beepOscillators();
    played?.end();

    player.cancelAll();

    expect(played?.cancelled).toBe(false);
  });

  it('on peut reprogrammer après une annulation', async () => {
    const { player } = setup();
    await player.unlock();
    player.schedule('countdown', 1);
    player.cancelAll();

    player.schedule('phaseStart', 5);

    const last = ctx().beepOscillators().at(-1);
    expect(last?.startedAt).toBeGreaterThanOrEqual(5);
    expect(last?.cancelled).toBe(false);
  });
});

describe('volume', () => {
  it('s’applique au gain général', async () => {
    const { player } = setup();
    await player.unlock();

    player.setVolume(0.4);

    expect(player.volume).toBe(0.4);
    expect(ctx().gains[0]?.gain.value).toBe(0.4);
  });

  it('réglé avant le déblocage, il est appliqué au déblocage', async () => {
    const { player } = setup();
    player.setVolume(0.25);

    await player.unlock();

    expect(ctx().gains[0]?.gain.value).toBe(0.25);
  });

  it('reste borné entre 0 et 1', () => {
    const { player } = setup();

    player.setVolume(3);
    expect(player.volume).toBe(1);
    player.setVolume(-1);
    expect(player.volume).toBe(0);
    player.setVolume(Number.NaN);
    expect(player.volume).toBe(0);
  });
});

describe('retour au premier plan', () => {
  it('reprend un contexte suspendu quand la page redevient visible', async () => {
    const { player } = setup();
    await player.unlock();
    setVisibility('hidden');
    ctx().setState('suspended');
    ctx().resume.mockClear();

    setVisibility('visible');

    expect(ctx().resume).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(player.state).toBe('running'));
  });

  it('reprend aussi depuis l’état « interrupted » de Safari', async () => {
    const { player } = setup();
    await player.unlock();
    ctx().setState('interrupted');
    ctx().resume.mockClear();

    setVisibility('visible');

    expect(ctx().resume).toHaveBeenCalledTimes(1);
  });

  it('ne fait rien quand la page passe au fond', async () => {
    const { player } = setup();
    await player.unlock();
    ctx().setState('suspended');
    ctx().resume.mockClear();

    setVisibility('hidden');

    expect(ctx().resume).not.toHaveBeenCalled();
  });

  it('ne fait rien tant que l’audio n’a jamais été débloqué', () => {
    setup();

    expect(() => setVisibility('visible')).not.toThrow();
    expect(FakeAudioContext.instances).toHaveLength(0);
  });

  it('prévient les abonnés à chaque changement d’état', async () => {
    const { player } = setup();
    const listener = vi.fn<() => void>();
    player.subscribe(listener);
    await player.unlock();
    listener.mockClear();

    ctx().setState('interrupted');

    expect(listener).toHaveBeenCalled();
    expect(player.state).toBe('interrupted');
  });

  it('un abonné désabonné n’est plus prévenu', async () => {
    const { player } = setup();
    const listener = vi.fn<() => void>();
    const unsubscribe = player.subscribe(listener);
    await player.unlock();
    unsubscribe();
    listener.mockClear();

    ctx().setState('suspended');

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('déblocage neuf (départ d’une course)', () => {
  it('remplace le contexte par un neuf, créé dans le geste, et ferme l’ancien', async () => {
    const { player } = setup();
    await player.unlock();
    const old = ctx();
    old.setState('interrupted'); // iPhone verrouillé entre deux chronos

    const unlocked = player.unlock({ fresh: true });

    expect(FakeAudioContext.instances).toHaveLength(2);
    const fresh = FakeAudioContext.instances[1]!;
    // Dans le geste : reprise et son silencieux sur le nouveau contexte
    expect(fresh.resume).toHaveBeenCalledTimes(1);
    expect(fresh.bufferSources).toHaveLength(1);
    expect(old.close).toHaveBeenCalled();
    await expect(unlocked).resolves.toBe(true);
    expect(player.state).toBe('running');
  });

  it('les bips partent sur le nouveau contexte, au volume réglé', async () => {
    const { player } = setup();
    await player.unlock();
    player.setVolume(0.4);

    await player.unlock({ fresh: true });
    player.schedule('countdown', 1);

    const fresh = FakeAudioContext.instances[1]!;
    expect(fresh.beepOscillators()).toHaveLength(1);
    expect(FakeAudioContext.instances[0]!.beepOscillators()).toHaveLength(0);
    expect(fresh.gains[0]?.gain.value).toBe(0.4);
  });

  it('les bips encore programmés sur l’ancien contexte sont coupés', async () => {
    const { player } = setup();
    await player.unlock();
    player.schedule('finish', 5);
    const [first] = ctx().beepOscillators();

    await player.unlock({ fresh: true });

    expect(first?.cancelled).toBe(true);
  });

  it('l’ancien contexte ne prévient plus les abonnés ; le nouveau, si', async () => {
    const { player } = setup();
    await player.unlock();
    const old = ctx();
    await player.unlock({ fresh: true });
    const listener = vi.fn<() => void>();
    player.subscribe(listener);

    old.setState('running');
    expect(listener).not.toHaveBeenCalled();
    FakeAudioContext.instances[1]!.setState('suspended');
    expect(listener).toHaveBeenCalled();
  });

  it('le retour au premier plan reprend le nouveau contexte, une seule fois', async () => {
    const { player } = setup();
    await player.unlock();
    await player.unlock({ fresh: true });
    const fresh = FakeAudioContext.instances[1]!;
    fresh.setState('suspended');
    fresh.resume.mockClear();

    setVisibility('visible');

    expect(fresh.resume).toHaveBeenCalledTimes(1);
  });

  it('sans contexte existant, se comporte comme un premier déblocage', async () => {
    const { player } = setup();

    await expect(player.unlock({ fresh: true })).resolves.toBe(true);
    expect(FakeAudioContext.instances).toHaveLength(1);
  });
});

describe('fermeture', () => {
  it('dispose() ferme le contexte et n’écoute plus la visibilité', async () => {
    const { player } = setup();
    await player.unlock();
    player.dispose();
    ctx().resume.mockClear();
    ctx().state = 'suspended';

    setVisibility('visible');

    expect(ctx().close).toHaveBeenCalled();
    expect(ctx().resume).not.toHaveBeenCalled();
  });
});
