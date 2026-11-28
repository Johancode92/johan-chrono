/**
 * Le déroulé d'un chrono : `compile(definition)` transforme une définition
 * (intervalles, boxe, EMOM, AMRAP, For Time) en suite de phases, et
 * `totalDurationMs` en donne la durée totale.
 *
 * Ce que ces tests protègent :
 *  - l'ordre, la durée, le début et le libellé de chaque phase, préparation comprise ;
 *  - aucun repos après le dernier tour, le repos entre séries, le retour au calme ;
 *  - une phase de 0 s n'existe pas (préparation, repos, repos entre séries, retour au calme) ;
 *  - le tour et la série affichés : au repos et en préparation, le tour à venir
 *    (décision de Johan du 28/11/2026) ;
 *  - l'alerte de fin posée sur les seules phases de travail (décision de Johan du 28/11/2026) ;
 *  - le libellé ROUND pour la boxe (décision de Johan du 28/11/2026) ;
 *  - le For Time qui monte, avec ou sans plafond ; les tours au tap en AMRAP et For Time seulement.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  compile,
  totalDurationMs,
  type AmrapDefinition,
  type BoxingDefinition,
  type EmomDefinition,
  type ForTimeDefinition,
  type IntervalDefinition,
} from '..';

const base = { id: 't1', name: 'Test', prepSeconds: 10, endWarningSeconds: 0 };

function interval(over: Partial<IntervalDefinition> = {}): IntervalDefinition {
  return {
    ...base,
    type: 'interval',
    workSeconds: 20,
    restSeconds: 10,
    rounds: 2,
    sets: 1,
    setRestSeconds: 0,
    cooldownSeconds: 0,
    ...over,
  };
}

function boxing(over: Partial<BoxingDefinition> = {}): BoxingDefinition {
  return {
    ...base,
    type: 'boxing',
    roundSeconds: 180,
    restSeconds: 60,
    rounds: 3,
    endWarningSeconds: 10,
    ...over,
  };
}

function emom(over: Partial<EmomDefinition> = {}): EmomDefinition {
  return { ...base, type: 'emom', intervalSeconds: 60, intervals: 3, ...over };
}

function amrap(over: Partial<AmrapDefinition> = {}): AmrapDefinition {
  return { ...base, type: 'amrap', durationSeconds: 720, endWarningSeconds: 60, ...over };
}

function forTime(over: Partial<ForTimeDefinition> = {}): ForTimeDefinition {
  return { ...base, type: 'forTime', capSeconds: 900, endWarningSeconds: 60, ...over };
}

describe('compile : intervalles', () => {
  it('enchaîne préparation, travail et repos, sans repos après le dernier tour', () => {
    expect(compile(interval())).toEqual([
      {
        kind: 'prep',
        label: 'PRÉPA',
        startMs: 0,
        durationMs: 10_000,
        counting: 'down',
        round: 1,
        totalRounds: 2,
        set: 1,
        totalSets: 1,
        endWarningMs: 0,
        tapLaps: false,
      },
      {
        kind: 'work',
        label: 'TRAVAIL',
        startMs: 10_000,
        durationMs: 20_000,
        counting: 'down',
        round: 1,
        totalRounds: 2,
        set: 1,
        totalSets: 1,
        endWarningMs: 0,
        tapLaps: false,
      },
      {
        kind: 'rest',
        label: 'REPOS',
        startMs: 30_000,
        durationMs: 10_000,
        counting: 'down',
        round: 2,
        totalRounds: 2,
        set: 1,
        totalSets: 1,
        endWarningMs: 0,
        tapLaps: false,
      },
      {
        kind: 'work',
        label: 'TRAVAIL',
        startMs: 40_000,
        durationMs: 20_000,
        counting: 'down',
        round: 2,
        totalRounds: 2,
        set: 1,
        totalSets: 1,
        endWarningMs: 0,
        tapLaps: false,
      },
    ]);
  });

  it('un seul tour : préparation puis travail, rien d’autre', () => {
    expect(compile(interval({ rounds: 1 }))).toMatchObject([
      { kind: 'prep', startMs: 0, durationMs: 10_000 },
      { kind: 'work', startMs: 10_000, durationMs: 20_000, round: 1, totalRounds: 1 },
    ]);
  });

  it('sans préparation (0 s), le premier travail commence à 0', () => {
    expect(compile(interval({ prepSeconds: 0 }))).toMatchObject([
      { kind: 'work', startMs: 0, round: 1 },
      { kind: 'rest', startMs: 20_000 },
      { kind: 'work', startMs: 30_000, round: 2 },
    ]);
  });

  it('sans repos (0 s), les travaux s’enchaînent', () => {
    expect(compile(interval({ restSeconds: 0, rounds: 3 }))).toMatchObject([
      { kind: 'prep' },
      { kind: 'work', startMs: 10_000, round: 1 },
      { kind: 'work', startMs: 30_000, round: 2 },
      { kind: 'work', startMs: 50_000, round: 3 },
    ]);
  });

  it('plusieurs séries : repos entre séries à la place du repos du dernier tour, tour et série à venir', () => {
    expect(compile(interval({ sets: 2, setRestSeconds: 30 }))).toMatchObject([
      { kind: 'prep', startMs: 0, round: 1, set: 1, totalSets: 2 },
      { kind: 'work', startMs: 10_000, round: 1, set: 1 },
      { kind: 'rest', startMs: 30_000, round: 2, set: 1 },
      { kind: 'work', startMs: 40_000, round: 2, set: 1 },
      { kind: 'setRest', label: 'REPOS', startMs: 60_000, durationMs: 30_000, round: 1, set: 2 },
      { kind: 'work', startMs: 90_000, round: 1, set: 2 },
      { kind: 'rest', startMs: 110_000, round: 2, set: 2 },
      { kind: 'work', startMs: 120_000, round: 2, set: 2, totalRounds: 2, totalSets: 2 },
    ]);
  });

  it('plusieurs séries sans repos entre séries (0 s) : la série suivante enchaîne', () => {
    expect(compile(interval({ rounds: 1, sets: 2, setRestSeconds: 0 }))).toMatchObject([
      { kind: 'prep' },
      { kind: 'work', startMs: 10_000, set: 1 },
      { kind: 'work', startMs: 30_000, set: 2 },
    ]);
  });

  it('retour au calme optionnel : une dernière phase après le dernier travail', () => {
    expect(compile(interval({ rounds: 1, sets: 2, setRestSeconds: 30, cooldownSeconds: 120 }))).toMatchObject(
      [
        { kind: 'prep' },
        { kind: 'work', startMs: 10_000, set: 1 },
        { kind: 'setRest', startMs: 30_000 },
        { kind: 'work', startMs: 60_000, set: 2 },
        {
          kind: 'cooldown',
          label: 'RETOUR AU CALME',
          startMs: 80_000,
          durationMs: 120_000,
          counting: 'down',
          round: 1,
          set: 2,
          endWarningMs: 0,
        },
      ],
    );
  });

  it('l’alerte de fin se pose sur chaque travail, jamais sur la préparation ni le repos', () => {
    const phases = compile(
      interval({ endWarningSeconds: 5, sets: 2, setRestSeconds: 30, cooldownSeconds: 60 }),
    );
    for (const phase of phases) {
      expect(phase.endWarningMs).toBe(phase.kind === 'work' ? 5_000 : 0);
    }
  });
});

describe('compile : boxe', () => {
  it('rounds et repos libellés ROUND / REPOS / PRÉPA, sans repos après le dernier round', () => {
    expect(compile(boxing())).toMatchObject([
      {
        kind: 'prep',
        label: 'PRÉPA',
        startMs: 0,
        durationMs: 10_000,
        round: 1,
        totalRounds: 3,
        endWarningMs: 0,
      },
      { kind: 'work', label: 'ROUND', startMs: 10_000, durationMs: 180_000, round: 1, endWarningMs: 10_000 },
      { kind: 'rest', label: 'REPOS', startMs: 190_000, durationMs: 60_000, round: 2, endWarningMs: 0 },
      { kind: 'work', label: 'ROUND', startMs: 250_000, round: 2, endWarningMs: 10_000 },
      { kind: 'rest', label: 'REPOS', startMs: 430_000, round: 3 },
      { kind: 'work', label: 'ROUND', startMs: 490_000, durationMs: 180_000, round: 3, set: 1, totalSets: 1 },
    ]);
  });

  it('aucun round ne se compte au tap', () => {
    expect(compile(boxing()).every((phase) => !phase.tapLaps)).toBe(true);
  });
});

describe('compile : EMOM', () => {
  it('une phase de travail par intervalle, sans repos, tour x/y', () => {
    expect(compile(emom())).toMatchObject([
      { kind: 'prep', durationMs: 10_000, round: 1, totalRounds: 3 },
      { kind: 'work', label: 'TRAVAIL', startMs: 10_000, durationMs: 60_000, round: 1, totalRounds: 3 },
      { kind: 'work', startMs: 70_000, durationMs: 60_000, round: 2 },
      { kind: 'work', startMs: 130_000, durationMs: 60_000, round: 3, tapLaps: false },
    ]);
  });
});

describe('compile : AMRAP', () => {
  it('une seule phase de travail qui descend, comptée au tap, avec l’alerte de fin', () => {
    expect(compile(amrap())).toEqual([
      {
        kind: 'prep',
        label: 'PRÉPA',
        startMs: 0,
        durationMs: 10_000,
        counting: 'down',
        round: 1,
        totalRounds: 1,
        set: 1,
        totalSets: 1,
        endWarningMs: 0,
        tapLaps: false,
      },
      {
        kind: 'work',
        label: 'TRAVAIL',
        startMs: 10_000,
        durationMs: 720_000,
        counting: 'down',
        round: 1,
        totalRounds: 1,
        set: 1,
        totalSets: 1,
        endWarningMs: 60_000,
        tapLaps: true,
      },
    ]);
  });
});

describe('compile : For Time', () => {
  it('avec plafond : une phase de travail qui monte jusqu’au plafond, comptée au tap', () => {
    expect(compile(forTime())).toMatchObject([
      { kind: 'prep', counting: 'down', durationMs: 10_000, tapLaps: false },
      {
        kind: 'work',
        label: 'TRAVAIL',
        startMs: 10_000,
        durationMs: 900_000,
        counting: 'up',
        endWarningMs: 60_000,
        tapLaps: true,
      },
    ]);
  });

  it('sans plafond : la phase de travail n’a pas de durée', () => {
    expect(compile(forTime({ capSeconds: null }))).toMatchObject([
      { kind: 'prep', durationMs: 10_000 },
      { kind: 'work', startMs: 10_000, durationMs: null, counting: 'up', tapLaps: true },
    ]);
  });
});

describe('totalDurationMs', () => {
  it('additionne toutes les phases, préparation comprise', () => {
    expect(totalDurationMs(compile(interval()))).toBe(60_000);
    expect(totalDurationMs(compile(boxing()))).toBe(670_000);
    expect(totalDurationMs(compile(emom()))).toBe(190_000);
    expect(totalDurationMs(compile(amrap()))).toBe(730_000);
    expect(totalDurationMs(compile(forTime()))).toBe(910_000);
  });

  it('For Time sans plafond : pas de durée totale (null)', () => {
    expect(totalDurationMs(compile(forTime({ capSeconds: null })))).toBeNull();
  });
});
