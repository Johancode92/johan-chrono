/**
 * Les signaux sonores : `cuesBetween(phases, prev, now)` donne les bips à jouer
 * entre deux images (deux `snapshot`). Le lot 3 leur donne un son par type.
 *
 * Ce que ces tests protègent :
 *  - quatre types distincts : début de phase, compte à rebours 3-2-1, alerte de fin, bip final ;
 *  - le 3-2-1 avant la fin de toute phase qui a une durée (décision de Johan du 28/11/2026) ;
 *  - l'alerte de fin, N s avant la fin de chaque travail (décision de Johan du 28/11/2026) ;
 *  - chaque signal sort exactement une fois, quel que soit le rythme des images,
 *    même après une pause ou un saut de phase ;
 *  - après un trou (app en arrière-plan), les bips en retard de plus d'1 s sont jetés,
 *    le bip final sonne toujours (décision de Johan du 28/11/2026) ;
 *  - l'arrêt (abandon) ne sonne pas ; « Terminé » sonne le bip final, une fois.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  compile,
  createRun,
  cuesBetween,
  finishRun,
  nextPhase,
  pauseRun,
  previousPhase,
  resumeRun,
  snapshot,
  startRun,
  stopRun,
  type Cue,
  type Phase,
  type RunState,
  type RunSnapshot,
  type TimerDefinition,
} from '..';

const T0 = 1_000_000; // heure de départ (ms), arbitraire

// Préparation 10 s, travail 20 s (alerte 5 s avant la fin), repos 10 s, travail 20 s : 60 s en tout
const def: TimerDefinition = {
  id: 't1',
  name: 'Test',
  type: 'interval',
  prepSeconds: 10,
  endWarningSeconds: 5,
  workSeconds: 20,
  restSeconds: 10,
  rounds: 2,
  sets: 1,
  setRestSeconds: 0,
  cooldownSeconds: 0,
};
const phases = compile(def);

const FULL_RUN: Cue[] = [
  { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'prep' },
  { type: 'countdown', atMs: 7_000, phaseIndex: 0, value: 3 },
  { type: 'countdown', atMs: 8_000, phaseIndex: 0, value: 2 },
  { type: 'countdown', atMs: 9_000, phaseIndex: 0, value: 1 },
  { type: 'phaseStart', atMs: 10_000, phaseIndex: 1, kind: 'work' },
  { type: 'endWarning', atMs: 25_000, phaseIndex: 1 },
  { type: 'countdown', atMs: 27_000, phaseIndex: 1, value: 3 },
  { type: 'countdown', atMs: 28_000, phaseIndex: 1, value: 2 },
  { type: 'countdown', atMs: 29_000, phaseIndex: 1, value: 1 },
  { type: 'phaseStart', atMs: 30_000, phaseIndex: 2, kind: 'rest' },
  { type: 'countdown', atMs: 37_000, phaseIndex: 2, value: 3 },
  { type: 'countdown', atMs: 38_000, phaseIndex: 2, value: 2 },
  { type: 'countdown', atMs: 39_000, phaseIndex: 2, value: 1 },
  { type: 'phaseStart', atMs: 40_000, phaseIndex: 3, kind: 'work' },
  { type: 'endWarning', atMs: 55_000, phaseIndex: 3 },
  { type: 'countdown', atMs: 57_000, phaseIndex: 3, value: 3 },
  { type: 'countdown', atMs: 58_000, phaseIndex: 3, value: 2 },
  { type: 'countdown', atMs: 59_000, phaseIndex: 3, value: 1 },
  { type: 'finish', atMs: 60_000 },
];

/**
 * Pilote d'écran : une image toutes les `stepMs` entre `from` et `to` (heures),
 * avec les commandes à appliquer à certaines heures. Rend tous les bips sortis.
 */
type Command = (p: Phase[], run: RunState, now: number) => RunState;
function play(
  p: Phase[],
  {
    from = T0,
    to,
    stepMs,
    commands = {},
  }: { from?: number; to: number; stepMs: number; commands?: Record<number, Command> },
): Cue[] {
  let run = createRun();
  let prev: RunSnapshot = snapshot(p, run, from);
  run = startRun(p, run, from);
  const cues: Cue[] = [];
  const emit = (now: number) => {
    const current = snapshot(p, run, now);
    cues.push(...cuesBetween(p, prev, current));
    prev = current;
  };
  emit(from);
  for (let now = from + stepMs; now <= to; now += stepMs) {
    emit(now);
    const command = commands[now];
    if (command) {
      run = command(p, run, now);
      emit(now);
    }
  }
  return cues;
}

/** Images aux heures données, sans commande ; rend les bips sortis. */
function frames(times: number[]): Cue[] {
  const run = startRun(phases, createRun(), T0);
  let prev = snapshot(phases, createRun(), T0);
  const cues: Cue[] = [];
  for (const t of times) {
    const now = snapshot(phases, run, t);
    cues.push(...cuesBetween(phases, prev, now));
    prev = now;
  }
  return cues;
}

/** Un seul travail, sans préparation ni repos. */
function onlyWork(workSeconds: number, endWarningSeconds: number): Phase[] {
  return compile({
    id: 'c',
    name: 'Court',
    type: 'interval',
    prepSeconds: 0,
    endWarningSeconds,
    workSeconds,
    restSeconds: 0,
    rounds: 1,
    sets: 1,
    setRestSeconds: 0,
    cooldownSeconds: 0,
  });
}

describe('cuesBetween : déroulé complet', () => {
  it.each([1, 16, 250, 1_000])(
    'chaque signal sort exactement une fois (une image toutes les %i ms)',
    (stepMs) => {
      expect(play(phases, { to: T0 + 61_000, stepMs })).toEqual(FULL_RUN);
    },
  );

  it('avant le départ : aucun signal', () => {
    const ready = snapshot(phases, createRun(), T0);
    expect(cuesBetween(phases, ready, snapshot(phases, createRun(), T0 + 5_000))).toEqual([]);
  });

  it('deux fois la même image : aucun signal', () => {
    const run = startRun(phases, createRun(), T0);
    const s = snapshot(phases, run, T0 + 9_000);
    expect(cuesBetween(phases, s, s)).toEqual([]);
  });

  it('après la fin, plus aucun signal', () => {
    const run = startRun(phases, createRun(), T0);
    const end = snapshot(phases, run, T0 + 61_000);
    expect(cuesBetween(phases, end, snapshot(phases, run, T0 + 70_000))).toEqual([]);
  });
});

describe('cuesBetween : pause', () => {
  it('une pause au milieu du 3-2-1 ne répète ni ne perd aucun signal', () => {
    const cues = play(phases, {
      to: T0 + 81_000,
      stepMs: 100,
      commands: { [T0 + 8_500]: pauseRun, [T0 + 28_500]: resumeRun },
    });
    expect(cues.map(({ type, atMs }) => ({ type, atMs }))).toEqual(
      FULL_RUN.map(({ type, atMs }) => ({ type, atMs })),
    );
  });

  it('pendant la pause, aucun signal', () => {
    const run = pauseRun(phases, startRun(phases, createRun(), T0), T0 + 6_500);
    expect(
      cuesBetween(phases, snapshot(phases, run, T0 + 6_500), snapshot(phases, run, T0 + 60_000)),
    ).toEqual([]);
  });
});

describe('cuesBetween : sauts de phase', () => {
  it('phase suivante : début de la phase atteinte, rien de la phase sautée', () => {
    const cues = play(phases, { to: T0 + 50_000, stepMs: 100, commands: { [T0 + 15_000]: nextPhase } });
    // saut à 15 s (position 15 s) vers le repos (position 30 s) ; la position avance ensuite de 35 s
    expect(cues).toEqual([
      ...FULL_RUN.slice(0, 5),
      { type: 'phaseStart', atMs: 30_000, phaseIndex: 2, kind: 'rest' },
      ...FULL_RUN.slice(10),
    ]);
  });

  it('phase précédente après plus de 3 s : la phase recommence, ses signaux ressortent une fois', () => {
    const cues = play(phases, { to: T0 + 66_000, stepMs: 100, commands: { [T0 + 15_000]: previousPhase } });
    expect(cues).toEqual([...FULL_RUN.slice(0, 5), ...FULL_RUN.slice(4)]);
  });

  it('phase précédente dans les 3 s : la préparation recommence, une fois', () => {
    const cues = play(phases, { to: T0 + 72_000, stepMs: 100, commands: { [T0 + 12_000]: previousPhase } });
    expect(cues).toEqual([...FULL_RUN.slice(0, 5), ...FULL_RUN]);
  });

  it('saut en pause : le début de phase sonne au saut, pas à la reprise', () => {
    const cues = play(phases, {
      to: T0 + 30_000,
      stepMs: 100,
      commands: { [T0 + 5_000]: pauseRun, [T0 + 6_000]: nextPhase, [T0 + 20_000]: resumeRun },
    });
    expect(cues).toEqual([FULL_RUN[0], { type: 'phaseStart', atMs: 10_000, phaseIndex: 1, kind: 'work' }]);
  });

  it('phase suivante sur la dernière phase : bip final, une fois', () => {
    const cues = play(phases, { to: T0 + 50_000, stepMs: 100, commands: { [T0 + 45_000]: nextPhase } });
    expect(cues).toEqual([...FULL_RUN.slice(0, 14), { type: 'finish', atMs: 45_000 }]);
  });
});

describe('cuesBetween : trou entre deux images (arrière-plan)', () => {
  it('après un trou de 40 s, les signaux manqués sont jetés, les suivants sortent', () => {
    const cues = frames([
      T0,
      T0 + 5_000,
      T0 + 45_000,
      T0 + 55_500,
      T0 + 57_000,
      T0 + 58_000,
      T0 + 59_000,
      T0 + 60_000,
    ]);
    expect(cues).toEqual([FULL_RUN[0], ...FULL_RUN.slice(14)]);
  });

  it('un signal en retard de moins d’1 s sort encore', () => {
    expect(frames([T0, T0 + 9_500, T0 + 10_999])).toEqual([FULL_RUN[0], FULL_RUN[3], FULL_RUN[4]]);
  });

  it('un signal en retard de plus d’1 s est jeté', () => {
    expect(frames([T0, T0 + 9_500, T0 + 11_001])).toEqual([FULL_RUN[0], FULL_RUN[3]]);
  });

  it('retour après la fin : le bip final sonne quand même, une fois', () => {
    expect(frames([T0, T0 + 5_000, T0 + 120_000, T0 + 130_000])).toEqual([
      FULL_RUN[0],
      { type: 'finish', atMs: 60_000 },
    ]);
  });
});

describe('cuesBetween : arrêt et « Terminé »', () => {
  it('l’arrêt ne sonne pas, et plus rien ne sort ensuite', () => {
    const cues = play(phases, { to: T0 + 70_000, stepMs: 100, commands: { [T0 + 26_000]: stopRun } });
    expect(cues).toEqual(FULL_RUN.slice(0, 6));
  });

  it('« Terminé » sonne le bip final une seule fois', () => {
    const cues = play(phases, { to: T0 + 70_000, stepMs: 100, commands: { [T0 + 26_000]: finishRun } });
    expect(cues).toEqual([...FULL_RUN.slice(0, 6), { type: 'finish', atMs: 26_000 }]);
  });
});

describe('cuesBetween : phases courtes et alertes', () => {
  it('phase de 3 s : 2 et 1 seulement (le 3 tomberait sur le début de phase)', () => {
    expect(play(onlyWork(3, 0), { to: T0 + 4_000, stepMs: 50 })).toEqual([
      { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'work' },
      { type: 'countdown', atMs: 1_000, phaseIndex: 0, value: 2 },
      { type: 'countdown', atMs: 2_000, phaseIndex: 0, value: 1 },
      { type: 'finish', atMs: 3_000 },
    ]);
  });

  it('phase de 1 s : aucun compte à rebours', () => {
    expect(play(onlyWork(1, 0), { to: T0 + 2_000, stepMs: 50 })).toEqual([
      { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'work' },
      { type: 'finish', atMs: 1_000 },
    ]);
  });

  it('alerte égale ou supérieure à la durée du travail : pas d’alerte', () => {
    const cues = play(onlyWork(10, 10), { to: T0 + 11_000, stepMs: 50 });
    expect(cues.filter((cue) => cue.type === 'endWarning')).toEqual([]);
  });

  it('alerte de 3 s : elle sort en plus du « 3 », chacun avec son type', () => {
    const cues = play(onlyWork(10, 3), { to: T0 + 11_000, stepMs: 50 });
    expect(cues.filter((cue) => cue.atMs === 7_000)).toEqual([
      { type: 'endWarning', atMs: 7_000, phaseIndex: 0 },
      { type: 'countdown', atMs: 7_000, phaseIndex: 0, value: 3 },
    ]);
  });
});

describe('cuesBetween : For Time', () => {
  it('avec plafond : alerte et 3-2-1 avant le plafond, bip final au plafond', () => {
    const ft = compile({
      id: 'f',
      name: 'FT',
      type: 'forTime',
      prepSeconds: 0,
      endWarningSeconds: 10,
      capSeconds: 60,
    });
    expect(play(ft, { to: T0 + 61_000, stepMs: 100 })).toEqual([
      { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'work' },
      { type: 'endWarning', atMs: 50_000, phaseIndex: 0 },
      { type: 'countdown', atMs: 57_000, phaseIndex: 0, value: 3 },
      { type: 'countdown', atMs: 58_000, phaseIndex: 0, value: 2 },
      { type: 'countdown', atMs: 59_000, phaseIndex: 0, value: 1 },
      { type: 'finish', atMs: 60_000 },
    ]);
  });

  it('sans plafond : ni alerte ni 3-2-1, bip final sur « Terminé »', () => {
    const ft = compile({
      id: 'f',
      name: 'FT',
      type: 'forTime',
      prepSeconds: 0,
      endWarningSeconds: 10,
      capSeconds: null,
    });
    expect(play(ft, { to: T0 + 400_000, stepMs: 500, commands: { [T0 + 300_000]: finishRun } })).toEqual([
      { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'work' },
      { type: 'finish', atMs: 300_000 },
    ]);
  });
});
