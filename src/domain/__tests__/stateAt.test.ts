/**
 * La lecture du temps : `stateAt(phases, elapsedMs)` dit où en est le déroulé
 * à une position donnée (temps écoulé depuis le départ, pauses exclues).
 *
 * Ce que ces tests protègent :
 *  - la phase en cours, le temps restant et le temps écoulé dans la phase ;
 *  - pile sur une frontière, 1 ms avant et après : la frontière appartient à la phase qui commence ;
 *  - le chiffre affiché : arrondi au-dessus quand ça descend (10, 9... 1), au-dessous quand ça monte ;
 *  - la progression totale (0 à 1), la fin, la position bornée entre 0 et la fin ;
 *  - le For Time qui monte, avec plafond (fin au plafond) et sans (jamais fini tout seul).
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import { compile, stateAt, type ForTimeDefinition, type IntervalDefinition } from '..';

// Préparation 10 s, travail 20 s, repos 10 s, travail 20 s : 60 s en tout
const intervalDef: IntervalDefinition = {
  id: 't1',
  name: 'Test',
  type: 'interval',
  prepSeconds: 10,
  endWarningSeconds: 0,
  workSeconds: 20,
  restSeconds: 10,
  rounds: 2,
  sets: 1,
  setRestSeconds: 0,
  cooldownSeconds: 0,
};
const phases = compile(intervalDef);

function forTime(capSeconds: number | null): ForTimeDefinition {
  return { id: 'f1', name: 'FT', type: 'forTime', prepSeconds: 10, endWarningSeconds: 0, capSeconds };
}

describe('stateAt : chrono qui descend', () => {
  it('à 0 : préparation, 10 s restantes, progression nulle', () => {
    expect(stateAt(phases, 0)).toEqual({
      phaseIndex: 0,
      phase: phases[0],
      elapsedMs: 0,
      phaseElapsedMs: 0,
      phaseRemainingMs: 10_000,
      displaySeconds: 10,
      progress: 0,
      finished: false,
    });
  });

  it('1 ms avant la frontière : encore la préparation, le chiffre affiche 1', () => {
    expect(stateAt(phases, 9_999)).toMatchObject({
      phaseIndex: 0,
      phaseElapsedMs: 9_999,
      phaseRemainingMs: 1,
      displaySeconds: 1,
    });
  });

  it('pile sur la frontière : la phase suivante commence, durée pleine', () => {
    expect(stateAt(phases, 10_000)).toMatchObject({
      phaseIndex: 1,
      phase: { kind: 'work', round: 1 },
      phaseElapsedMs: 0,
      phaseRemainingMs: 20_000,
      displaySeconds: 20,
    });
  });

  it('1 ms après la frontière : le chiffre reste 20 (arrondi au-dessus)', () => {
    expect(stateAt(phases, 10_001)).toMatchObject({
      phaseIndex: 1,
      phaseRemainingMs: 19_999,
      displaySeconds: 20,
    });
  });

  it('au repos : tour à venir et progression à mi-parcours', () => {
    expect(stateAt(phases, 30_000)).toMatchObject({
      phaseIndex: 2,
      phase: { kind: 'rest', round: 2, totalRounds: 2 },
      phaseRemainingMs: 10_000,
      progress: 0.5,
      finished: false,
    });
  });

  it('1 ms avant la fin : dernier travail, pas encore fini', () => {
    expect(stateAt(phases, 59_999)).toMatchObject({
      phaseIndex: 3,
      phaseRemainingMs: 1,
      displaySeconds: 1,
      finished: false,
    });
  });

  it('pile à la fin : fini, dernière phase, 0 restant, progression 1', () => {
    expect(stateAt(phases, 60_000)).toEqual({
      phaseIndex: 3,
      phase: phases[3],
      elapsedMs: 60_000,
      phaseElapsedMs: 20_000,
      phaseRemainingMs: 0,
      displaySeconds: 0,
      progress: 1,
      finished: true,
    });
  });

  it('au-delà de la fin (retour de l’arrière-plan) : identique à la fin', () => {
    expect(stateAt(phases, 999_999)).toEqual(stateAt(phases, 60_000));
  });

  it('position négative : identique au départ', () => {
    expect(stateAt(phases, -500)).toEqual(stateAt(phases, 0));
  });
});

describe('stateAt : For Time qui monte', () => {
  it('avec plafond : temps écoulé depuis le début du travail, arrondi au-dessous', () => {
    const ft = compile(forTime(600));
    expect(stateAt(ft, 10_000 + 65_500)).toMatchObject({
      phaseIndex: 1,
      phaseElapsedMs: 65_500,
      phaseRemainingMs: 534_500,
      displaySeconds: 65,
      progress: 75_500 / 610_000,
      finished: false,
    });
  });

  it('la préparation descend quand même', () => {
    expect(stateAt(compile(forTime(600)), 2_500)).toMatchObject({ phaseIndex: 0, displaySeconds: 8 });
  });

  it('avec plafond atteint : fini, le chiffre affiche le plafond', () => {
    expect(stateAt(compile(forTime(600)), 610_000)).toMatchObject({
      phaseIndex: 1,
      phaseElapsedMs: 600_000,
      phaseRemainingMs: 0,
      displaySeconds: 600,
      progress: 1,
      finished: true,
    });
  });

  it('sans plafond : jamais fini tout seul, ni restant ni progression', () => {
    expect(stateAt(compile(forTime(null)), 10_000 + 3_600_000)).toMatchObject({
      phaseIndex: 1,
      elapsedMs: 3_610_000,
      phaseElapsedMs: 3_600_000,
      phaseRemainingMs: null,
      displaySeconds: 3_600,
      progress: null,
      finished: false,
    });
  });
});
