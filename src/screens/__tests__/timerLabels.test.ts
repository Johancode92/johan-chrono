/**
 * Libellés des chronos : le nom suit les réglages qu'il contient.
 *
 * Ce que ces tests protègent :
 *  - le « × N » (ou « xN », « x N ») du nom suit le nombre de tours quand
 *    Johan le change dans l'éditeur, qu'il ait tapé le nom ou non ;
 *  - seul un nombre égal à l'ancien réglage bouge : rien d'autre dans le nom
 *    (durées, « Max6 », un « × 5 » qui ne correspond pas) ;
 *  - un nom sans nombre de tours reste tel quel ;
 *  - les durées écrites suivent aussi : « 3’ / 1’ » (boxe : round puis repos),
 *    « 20/10 » (intervalles : travail/repos en secondes), « 12’ » (durée de
 *    l'AMRAP, plafond du For Time, durée totale de l'EMOM), au besoin « 2’30 »
 *    ou « 30” » ;
 *  - une durée qui ne correspond pas à l'ancien réglage ne bouge pas ;
 *  - `withCount` change le nombre de tours et le nom d'un coup (résumé).
 *
 * Import du vrai module, jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TIMERS, type TimerDefinition } from '../../domain';
import { renameCount, renameForSettings, withCount } from '../timerLabels';

const builtIn = (id: string) => BUILT_IN_TIMERS.find((t) => t.id === id)!;
/** Le nom après une modification des réglages. */
const renamed = (before: TimerDefinition, patch: Record<string, number | string | null>) =>
  renameForSettings(before, { ...before, ...patch } as TimerDefinition);

describe('renameCount', () => {
  it('remplace le « × N » des modèles', () => {
    expect(renameCount('Boxe 3’ / 1’ × 6', 6, 4)).toBe('Boxe 3’ / 1’ × 4');
    expect(renameCount('Tabata 20/10 × 8', 8, 7)).toBe('Tabata 20/10 × 7');
    expect(renameCount('Intervalles 40/20 × 10', 10, 9)).toBe('Intervalles 40/20 × 9');
  });

  it('remplace aussi « x6 », « x 6 » et « X6 » tapés à la main', () => {
    expect(renameCount('Box 3 minutes 1 minute x6', 6, 4)).toBe('Box 3 minutes 1 minute x4');
    expect(renameCount('Box x 6 rounds', 6, 12)).toBe('Box x 12 rounds');
    expect(renameCount('X6 sac', 6, 5)).toBe('X5 sac');
    expect(renameCount('Sac ×6', 6, 5)).toBe('Sac ×5');
  });

  it('ne touche qu’au nombre égal à l’ancien réglage, le dernier s’il y en a plusieurs', () => {
    expect(renameCount('Boxe × 5', 6, 4)).toBe('Boxe × 5');
    expect(renameCount('Circuit x6 × 6', 6, 3)).toBe('Circuit x6 × 3');
    expect(renameCount('Boxe × 16', 1, 2)).toBe('Boxe × 16');
  });

  it('ignore un x collé à un mot', () => {
    expect(renameCount('Max6 x6', 6, 4)).toBe('Max6 x4');
    expect(renameCount('Max6', 6, 4)).toBe('Max6');
  });

  it('un nom sans nombre de tours reste tel quel', () => {
    expect(renameCount('EMOM 10’', 10, 12)).toBe('EMOM 10’');
    expect(renameCount('Boxe du mardi', 6, 5)).toBe('Boxe du mardi');
  });
});

describe('renameForSettings', () => {
  const boxe = builtIn('builtin-boxe-3-1'); // Boxe 3’ / 1’ × 6
  const tabata = builtIn('builtin-tabata'); // Tabata 20/10 × 8

  it('boxe : le round puis le repos, en minutes', () => {
    expect(renamed(boxe, { roundSeconds: 120 })).toBe('Boxe 2’ / 1’ × 6');
    expect(renamed(boxe, { restSeconds: 120 })).toBe('Boxe 3’ / 2’ × 6');
    expect(renamed(boxe, { rounds: 4 })).toBe('Boxe 3’ / 1’ × 4');
  });

  it('boxe : durée qui ne tombe pas sur la minute, « 2’30 » ou « 30” »', () => {
    expect(renamed(boxe, { roundSeconds: 150 })).toBe('Boxe 2’30 / 1’ × 6');
    expect(renamed(boxe, { restSeconds: 30 })).toBe('Boxe 3’ / 30” × 6');
    const odd = { ...boxe, name: 'Boxe 2’30 / 30”', roundSeconds: 150, restSeconds: 30 };
    expect(renamed(odd, { roundSeconds: 180, restSeconds: 45 })).toBe('Boxe 3’ / 45”');
  });

  it('boxe : apostrophe droite tapée à la main, gardée', () => {
    expect(renamed({ ...boxe, name: "Sac 3' / 1'" }, { roundSeconds: 120 })).toBe("Sac 2' / 1'");
    expect(renamed({ ...boxe, name: "Sac 3' / 1'" }, { restSeconds: 30 })).toBe('Sac 3\' / 30"');
  });

  it('une durée du nom qui ne correspond pas au réglage ne bouge pas', () => {
    expect(renamed({ ...boxe, name: 'Boxe 5’ / 1’' }, { roundSeconds: 120 })).toBe('Boxe 5’ / 1’');
    expect(renamed({ ...tabata, name: 'Tabata 45/15' }, { workSeconds: 30 })).toBe('Tabata 45/15');
  });

  it('intervalles : « travail/repos » en secondes', () => {
    expect(renamed(tabata, { workSeconds: 30 })).toBe('Tabata 30/10 × 8');
    expect(renamed(tabata, { restSeconds: 15 })).toBe('Tabata 20/15 × 8');
    expect(renamed(tabata, { rounds: 6 })).toBe('Tabata 20/10 × 6');
  });

  it('EMOM : la durée totale (intervalles × durée)', () => {
    const emom = builtIn('builtin-emom-10'); // EMOM 10’, 10 × 60 s
    expect(renamed(emom, { intervals: 12 })).toBe('EMOM 12’');
    expect(renamed(emom, { intervalSeconds: 90 })).toBe('EMOM 15’');
  });

  it('AMRAP et For Time : la durée et le plafond', () => {
    expect(renamed(builtIn('builtin-amrap-12'), { durationSeconds: 900 })).toBe('AMRAP 15’');
    const forTime = builtIn('builtin-fortime-15');
    expect(renamed(forTime, { capSeconds: 1200 })).toBe('For Time plafond 20’');
    expect(renamed(forTime, { capSeconds: null })).toBe('For Time plafond 15’');
  });

  it('un nom sans réglage écrit reste tel quel', () => {
    expect(renamed({ ...boxe, name: 'Boxe du mardi' }, { roundSeconds: 120, rounds: 3 })).toBe(
      'Boxe du mardi',
    );
  });

  it('changement de type : le nom n’est pas touché', () => {
    expect(renameForSettings(boxe, { ...tabata, name: boxe.name })).toBe(boxe.name);
  });
});

describe('withCount', () => {
  it('change le nombre de tours et le nom', () => {
    const next = withCount(builtIn('builtin-boxe-3-1'), 4);
    expect(next).toMatchObject({ rounds: 4, name: 'Boxe 3’ / 1’ × 4' });
  });

  it('EMOM : le nombre d’intervalles', () => {
    expect(withCount(builtIn('builtin-emom-10'), 12)).toMatchObject({ intervals: 12, name: 'EMOM 12’' });
  });

  it('même nombre, ou chrono sans tours : le chrono tel quel', () => {
    const boxe = builtIn('builtin-boxe-3-1');
    expect(withCount(boxe, 6)).toBe(boxe);
    const amrap = builtIn('builtin-amrap-12');
    expect(withCount(amrap, 3)).toBe(amrap);
  });
});
