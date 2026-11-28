/**
 * Les tours au tap (AMRAP, For Time) et le résumé de fin : `tapLap` ajoute un
 * tour horodaté, `summarize` donne la durée, les tours et les temps intermédiaires.
 *
 * Ce que ces tests protègent :
 *  - un tap ne compte que pendant le travail d'un AMRAP ou d'un For Time, chrono en marche ;
 *  - un tap moins de 2 s après le précédent ne compte pas (décision de Johan du 28/11/2026) ;
 *  - les temps des tours, mesurés depuis le début du travail (préparation exclue) ;
 *  - la durée du résumé : position atteinte dans le déroulé, préparation exclue ; un saut compte
 *    comme passé (décision de Johan du 28/11/2026) ;
 *  - le For Time arrêté par son plafond est marqué comme tel ;
 *  - revenir en arrière efface les tours d'après la position atteinte.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  compile,
  createRun,
  finishRun,
  nextPhase,
  pauseRun,
  previousPhase,
  resumeRun,
  startRun,
  stopRun,
  summarize,
  tapLap,
  type Phase,
  type RunState,
} from '..';

const T0 = 1_000_000; // heure de départ (ms), arbitraire

// Préparation 10 s puis AMRAP de 5 min
const amrap = compile({
  id: 'a',
  name: 'AMRAP',
  type: 'amrap',
  prepSeconds: 10,
  endWarningSeconds: 0,
  durationSeconds: 300,
});
// Préparation 10 s puis For Time plafonné à 15 min
const forTime = compile({
  id: 'f',
  name: 'FT',
  type: 'forTime',
  prepSeconds: 10,
  endWarningSeconds: 0,
  capSeconds: 900,
});
// Préparation 10 s, travail 20 s, repos 10 s, travail 20 s : 60 s en tout
const interval = compile({
  id: 'i',
  name: 'Int',
  type: 'interval',
  prepSeconds: 10,
  endWarningSeconds: 0,
  workSeconds: 20,
  restSeconds: 10,
  rounds: 2,
  sets: 1,
  setRestSeconds: 0,
  cooldownSeconds: 0,
});

function tapAt(phases: Phase[], run: RunState, times: number[]): RunState {
  return times.reduce((r, t) => tapLap(phases, r, t), run);
}

describe('tapLap', () => {
  it('AMRAP : chaque tap pendant le travail ajoute un tour, temps depuis le début du travail', () => {
    const run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 70_000, T0 + 100_000]);
    expect(summarize(amrap, run, T0 + 120_000).laps).toEqual([
      { number: 1, atMs: 60_000, splitMs: 60_000 },
      { number: 2, atMs: 90_000, splitMs: 30_000 },
    ]);
  });

  it('un tap pendant la préparation ne compte pas', () => {
    const run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 5_000]);
    expect(summarize(amrap, run, T0 + 20_000).laps).toEqual([]);
  });

  it('un tap moins de 2 s après le précédent ne compte pas, à 2 s pile il compte', () => {
    const run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 70_000, T0 + 71_999, T0 + 72_000]);
    expect(summarize(amrap, run, T0 + 80_000).laps).toEqual([
      { number: 1, atMs: 60_000, splitMs: 60_000 },
      { number: 2, atMs: 62_000, splitMs: 2_000 },
    ]);
  });

  it('un tap en pause ne compte pas', () => {
    const paused = pauseRun(amrap, startRun(amrap, createRun(), T0), T0 + 50_000);
    expect(summarize(amrap, tapLap(amrap, paused, T0 + 60_000), T0 + 60_000).laps).toEqual([]);
  });

  it('un tap avant le départ, après la fin ou après l’arrêt ne compte pas', () => {
    const started = startRun(amrap, createRun(), T0);
    expect(summarize(amrap, tapLap(amrap, createRun(), T0), T0).laps).toEqual([]);
    expect(summarize(amrap, tapLap(amrap, started, T0 + 400_000), T0 + 400_000).laps).toEqual([]);
    const stopped = stopRun(amrap, started, T0 + 50_000);
    expect(summarize(amrap, tapLap(amrap, stopped, T0 + 60_000), T0 + 60_000).laps).toEqual([]);
  });

  it('intervalles, boxe, EMOM : les taps ne comptent pas', () => {
    const run = tapAt(interval, startRun(interval, createRun(), T0), [T0 + 15_000, T0 + 45_000]);
    expect(summarize(interval, run, T0 + 50_000).laps).toEqual([]);
  });

  it('revenir en arrière efface les tours d’après la position atteinte', () => {
    let run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 70_000, T0 + 100_000]);
    run = previousPhase(amrap, run, T0 + 101_000); // 91 s dans l'AMRAP : il recommence
    run = tapLap(amrap, run, T0 + 131_000);
    expect(summarize(amrap, run, T0 + 140_000).laps).toEqual([{ number: 1, atMs: 30_000, splitMs: 30_000 }]);
  });
});

describe('summarize', () => {
  it('AMRAP fini tout seul : durée de l’AMRAP, tours et temps intermédiaires', () => {
    const run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 70_000, T0 + 150_000]);
    expect(summarize(amrap, run, T0 + 400_000)).toEqual({
      status: 'finished',
      durationMs: 300_000,
      laps: [
        { number: 1, atMs: 60_000, splitMs: 60_000 },
        { number: 2, atMs: 140_000, splitMs: 80_000 },
      ],
      timeCapped: false,
    });
  });

  it('For Time « Terminé » à 7 min : durée 7 min, pas de plafond atteint', () => {
    let run = tapAt(forTime, startRun(forTime, createRun(), T0), [T0 + 130_000, T0 + 250_000]);
    run = finishRun(forTime, run, T0 + 430_000);
    expect(summarize(forTime, run, T0 + 999_000)).toEqual({
      status: 'finished',
      durationMs: 420_000,
      laps: [
        { number: 1, atMs: 120_000, splitMs: 120_000 },
        { number: 2, atMs: 240_000, splitMs: 120_000 },
      ],
      timeCapped: false,
    });
  });

  it('For Time arrêté par son plafond : durée du plafond, plafond atteint', () => {
    const run = startRun(forTime, createRun(), T0);
    expect(summarize(forTime, run, T0 + 2_000_000)).toMatchObject({
      status: 'finished',
      durationMs: 900_000,
      timeCapped: true,
    });
  });

  it('course arrêtée : statut arrêté, durée jusqu’à l’arrêt', () => {
    const run = stopRun(amrap, startRun(amrap, createRun(), T0), T0 + 95_000);
    expect(summarize(amrap, run, T0 + 200_000)).toEqual({
      status: 'stopped',
      durationMs: 85_000,
      laps: [],
      timeCapped: false,
    });
  });

  it('arrêt pendant la préparation : durée 0', () => {
    const run = stopRun(amrap, startRun(amrap, createRun(), T0), T0 + 4_000);
    expect(summarize(amrap, run, T0 + 4_000).durationMs).toBe(0);
  });

  it('en cours de route : le résumé donne la durée et les tours à cet instant', () => {
    const run = tapAt(amrap, startRun(amrap, createRun(), T0), [T0 + 70_000]);
    expect(summarize(amrap, run, T0 + 80_000)).toMatchObject({ status: 'running', durationMs: 70_000 });
  });

  it('intervalles : durée hors préparation, et un repos sauté compte comme passé', () => {
    let run = startRun(interval, createRun(), T0);
    expect(summarize(interval, run, T0 + 90_000).durationMs).toBe(50_000);
    run = nextPhase(interval, run, T0 + 31_000); // repos sauté : 9 s gagnées
    expect(summarize(interval, run, T0 + 90_000)).toEqual({
      status: 'finished',
      durationMs: 50_000,
      laps: [],
      timeCapped: false,
    });
  });

  it('une pause ne compte pas dans la durée', () => {
    let run = startRun(amrap, createRun(), T0);
    run = pauseRun(amrap, run, T0 + 60_000);
    run = resumeRun(amrap, run, T0 + 120_000);
    expect(summarize(amrap, run, T0 + 130_000).durationMs).toBe(60_000);
  });
});
