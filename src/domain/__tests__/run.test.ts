/**
 * L'état de course et ses commandes, en fonctions pures : l'heure (ms) entre
 * toujours en paramètre, la position vient d'horodatages, jamais d'un compteur.
 *
 * Ce que ces tests protègent :
 *  - démarrer, pause, reprise : le temps en pause ne compte pas, même après plusieurs pauses ;
 *  - la fin toute seule à la fin du déroulé, et rien ne bouge ensuite ;
 *  - arrêt (abandon) et « Terminé » (fin voulue) : la position se fige ;
 *  - phase suivante : début de la phase suivante ; sur la dernière phase, c'est « Terminé »
 *    (décision de Johan du 28/11/2026) ;
 *  - phase précédente : début de la phase en cours si on y est depuis plus de 3 s,
 *    sinon début de la phase d'avant (décision de Johan du 28/11/2026) ;
 *  - un saut en pause reste en pause (décision de Johan du 28/11/2026) ;
 *  - une commande hors de propos ne change rien.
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
  snapshot,
  startRun,
  stopRun,
  type IntervalDefinition,
} from '..';

// Préparation 10 s, travail 20 s, repos 10 s, travail 20 s : 60 s en tout
const def: IntervalDefinition = {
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
const phases = compile(def);
const T0 = 1_000_000; // heure de départ (ms), arbitraire

function startedAt(now = T0) {
  return startRun(phases, createRun(), now);
}

describe('départ, pause, reprise', () => {
  it('avant le départ : prêt, position 0, quelle que soit l’heure', () => {
    expect(snapshot(phases, createRun(), T0 + 50_000)).toMatchObject({
      status: 'ready',
      elapsedMs: 0,
      phaseIndex: 0,
    });
  });

  it('après le départ, la position suit l’horloge', () => {
    expect(snapshot(phases, startedAt(), T0 + 5_000)).toMatchObject({ status: 'running', elapsedMs: 5_000 });
  });

  it('en pause, la position ne bouge plus', () => {
    const paused = pauseRun(phases, startedAt(), T0 + 5_000);
    expect(snapshot(phases, paused, T0 + 50_000)).toMatchObject({ status: 'paused', elapsedMs: 5_000 });
  });

  it('à la reprise, le temps passé en pause ne compte pas', () => {
    const paused = pauseRun(phases, startedAt(), T0 + 5_000);
    const resumed = resumeRun(phases, paused, T0 + 50_000);
    expect(snapshot(phases, resumed, T0 + 52_000)).toMatchObject({ status: 'running', elapsedMs: 7_000 });
  });

  it('plusieurs pauses s’additionnent sans dérive', () => {
    let run = startedAt();
    run = pauseRun(phases, run, T0 + 3_000);
    run = resumeRun(phases, run, T0 + 10_000);
    run = pauseRun(phases, run, T0 + 14_000);
    run = resumeRun(phases, run, T0 + 100_000);
    expect(snapshot(phases, run, T0 + 100_500)).toMatchObject({ elapsedMs: 7_500, phaseIndex: 0 });
  });

  it('démarrer une course déjà partie ne change rien', () => {
    const run = startedAt();
    expect(startRun(phases, run, T0 + 4_000)).toEqual(run);
  });

  it('pause en pause et reprise en marche ne changent rien', () => {
    const run = startedAt();
    const paused = pauseRun(phases, run, T0 + 1_000);
    expect(pauseRun(phases, paused, T0 + 2_000)).toEqual(paused);
    expect(resumeRun(phases, run, T0 + 2_000)).toEqual(run);
  });

  it('avant le départ, les commandes ne changent rien', () => {
    const ready = createRun();
    expect(pauseRun(phases, ready, T0)).toEqual(ready);
    expect(resumeRun(phases, ready, T0)).toEqual(ready);
    expect(nextPhase(phases, ready, T0)).toEqual(ready);
    expect(previousPhase(phases, ready, T0)).toEqual(ready);
    expect(finishRun(phases, ready, T0)).toEqual(ready);
  });
});

describe('fin, arrêt et « Terminé »', () => {
  it('à la fin du déroulé, la course est finie toute seule, position bornée à la fin', () => {
    expect(snapshot(phases, startedAt(), T0 + 70_000)).toMatchObject({
      status: 'finished',
      elapsedMs: 60_000,
      finished: true,
    });
  });

  it('après la fin, pause et reprise ne relancent rien', () => {
    let run = pauseRun(phases, startedAt(), T0 + 70_000);
    run = resumeRun(phases, run, T0 + 80_000);
    expect(snapshot(phases, run, T0 + 90_000)).toMatchObject({ status: 'finished', elapsedMs: 60_000 });
  });

  it('l’arrêt fige la position et ne finit pas la course', () => {
    const stopped = stopRun(phases, startedAt(), T0 + 12_000);
    expect(snapshot(phases, stopped, T0 + 40_000)).toMatchObject({
      status: 'stopped',
      elapsedMs: 12_000,
      phaseIndex: 1,
    });
  });

  it('l’arrêt marche aussi en pause', () => {
    const paused = pauseRun(phases, startedAt(), T0 + 4_000);
    expect(snapshot(phases, stopRun(phases, paused, T0 + 9_000), T0 + 9_000)).toMatchObject({
      status: 'stopped',
      elapsedMs: 4_000,
    });
  });

  it('« Terminé » finit la course à la position atteinte', () => {
    const done = finishRun(phases, startedAt(), T0 + 25_000);
    expect(snapshot(phases, done, T0 + 99_000)).toMatchObject({ status: 'finished', elapsedMs: 25_000 });
  });

  it('une course finie ou arrêtée ne bouge plus, quelle que soit la commande', () => {
    for (const ended of [
      finishRun(phases, startedAt(), T0 + 25_000),
      stopRun(phases, startedAt(), T0 + 25_000),
    ]) {
      for (const command of [startRun, pauseRun, resumeRun, stopRun, finishRun, nextPhase, previousPhase]) {
        expect(snapshot(phases, command(phases, ended, T0 + 30_000), T0 + 40_000)).toEqual(
          snapshot(phases, ended, T0 + 40_000),
        );
      }
    }
  });

  it('For Time sans plafond : ne finit jamais tout seul, « Terminé » le finit', () => {
    const ft = compile({
      id: 'f',
      name: 'FT',
      type: 'forTime',
      prepSeconds: 0,
      endWarningSeconds: 0,
      capSeconds: null,
    });
    const run = startRun(ft, createRun(), T0);
    expect(snapshot(ft, run, T0 + 7_200_000)).toMatchObject({ status: 'running', elapsedMs: 7_200_000 });
    expect(snapshot(ft, finishRun(ft, run, T0 + 421_000), T0 + 500_000)).toMatchObject({
      status: 'finished',
      elapsedMs: 421_000,
    });
  });
});

describe('phase suivante', () => {
  it('saute au début de la phase suivante, et la course continue', () => {
    const run = nextPhase(phases, startedAt(), T0 + 5_000);
    expect(snapshot(phases, run, T0 + 5_000)).toMatchObject({ phaseIndex: 1, elapsedMs: 10_000 });
    expect(snapshot(phases, run, T0 + 6_000)).toMatchObject({ status: 'running', elapsedMs: 11_000 });
  });

  it('pile au début d’une phase, saute à la suivante', () => {
    const run = nextPhase(phases, startedAt(), T0 + 10_000);
    expect(snapshot(phases, run, T0 + 10_000)).toMatchObject({ phaseIndex: 2, elapsedMs: 30_000 });
  });

  it('sur la dernière phase : la course est terminée à la position atteinte', () => {
    const run = nextPhase(phases, startedAt(), T0 + 45_000);
    expect(snapshot(phases, run, T0 + 90_000)).toMatchObject({ status: 'finished', elapsedMs: 45_000 });
  });

  it('en pause : saute et reste en pause', () => {
    const paused = pauseRun(phases, startedAt(), T0 + 5_000);
    const run = nextPhase(phases, paused, T0 + 8_000);
    expect(snapshot(phases, run, T0 + 60_000)).toMatchObject({
      status: 'paused',
      phaseIndex: 1,
      elapsedMs: 10_000,
    });
    expect(snapshot(phases, resumeRun(phases, run, T0 + 60_000), T0 + 61_000)).toMatchObject({
      status: 'running',
      elapsedMs: 11_000,
    });
  });
});

describe('phase précédente', () => {
  it('plus de 3 s dans la phase : retour au début de la phase en cours', () => {
    const run = previousPhase(phases, startedAt(), T0 + 15_000);
    expect(snapshot(phases, run, T0 + 15_000)).toMatchObject({ phaseIndex: 1, elapsedMs: 10_000 });
    expect(snapshot(phases, run, T0 + 16_000)).toMatchObject({ status: 'running', elapsedMs: 11_000 });
  });

  it('3 s et 1 ms dans la phase : début de la phase en cours', () => {
    const run = previousPhase(phases, startedAt(), T0 + 13_001);
    expect(snapshot(phases, run, T0 + 13_001)).toMatchObject({ phaseIndex: 1, elapsedMs: 10_000 });
  });

  it('3 s pile ou moins dans la phase : début de la phase d’avant', () => {
    for (const at of [10_000, 12_000, 13_000]) {
      const run = previousPhase(phases, startedAt(), T0 + at);
      expect(snapshot(phases, run, T0 + at)).toMatchObject({ phaseIndex: 0, elapsedMs: 0 });
    }
  });

  it('au repos depuis 1 s : début du travail d’avant', () => {
    const run = previousPhase(phases, startedAt(), T0 + 31_000);
    expect(snapshot(phases, run, T0 + 31_000)).toMatchObject({ phaseIndex: 1, elapsedMs: 10_000 });
  });

  it('dans la première phase : retour au tout début', () => {
    const run = previousPhase(phases, startedAt(), T0 + 1_000);
    expect(snapshot(phases, run, T0 + 1_000)).toMatchObject({
      phaseIndex: 0,
      elapsedMs: 0,
      status: 'running',
    });
  });

  it('en pause : recule et reste en pause', () => {
    const paused = pauseRun(phases, startedAt(), T0 + 35_000);
    const run = previousPhase(phases, paused, T0 + 36_000);
    expect(snapshot(phases, run, T0 + 90_000)).toMatchObject({
      status: 'paused',
      phaseIndex: 2,
      elapsedMs: 30_000,
    });
  });
});
