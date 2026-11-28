/**
 * La programmation des bips à l'avance : `scheduleCues` dit, à chaque image,
 * quels bips programmer sur l'horloge audio et dans combien de temps ;
 * `resetCueSchedule` repart d'une image après une commande ou un retour au
 * premier plan (l'écran annule alors tous les bips déjà programmés).
 *
 * Ce que ces tests protègent :
 *  - chaque bip est donné avant son heure (jusqu'à 500 ms d'avance), avec son
 *    délai, pour tomber pile même si l'écran rame ;
 *  - chaque bip n'est donné qu'une fois, quel que soit le rythme des images ;
 *  - pause : rien pendant la pause ; à la reprise, les bips annulés reviennent ;
 *  - saut de phase : le début de la phase atteinte, tout de suite, et rien de
 *    l'ancienne phase ;
 *  - trou d'images (app revenue du fond) : tout est annulé, aucun bip en
 *    retard, seuls ceux à venir sont programmés ;
 *  - arrêt : silence ; « Terminé » : le bip final, tout de suite.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  CUE_HORIZON_MS,
  compile,
  createCueSchedule,
  createRun,
  finishRun,
  nextPhase,
  pauseRun,
  resetCueSchedule,
  resumeRun,
  scheduleCues,
  startRun,
  stopRun,
  type Cue,
  type CueSchedule,
  type RunCommand,
  type RunState,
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

/** Les positions (ms dans le déroulé) de tous les bips d'une course complète. */
const ALL_CUES_AT = [
  0, 7_000, 8_000, 9_000, 10_000, 25_000, 27_000, 28_000, 29_000, 30_000, 37_000, 38_000, 39_000, 40_000,
  55_000, 57_000, 58_000, 59_000, 60_000,
];

/** Un écran simulé : la course, le plan des bips et ce qu'il a programmé. */
function screen() {
  let run: RunState = createRun();
  let schedule: CueSchedule = createCueSchedule();
  /** Bips programmés et pas annulés, avec leur heure prévue (ms). */
  let pending: { cue: Cue; at: number }[] = [];
  const steps: { cancelAll: boolean; cues: { cue: Cue; inMs: number }[] }[] = [];

  const frame = (now: number) => {
    const step = scheduleCues(phases, schedule, run, now);
    schedule = step.schedule;
    if (step.cancelAll) pending = pending.filter(({ at }) => at <= now);
    pending.push(...step.cues.map(({ cue, inMs }) => ({ cue, at: now + inMs })));
    steps.push({ cancelAll: step.cancelAll, cues: step.cues });
    return step;
  };

  /** Commande de Johan : annule tout ce qui n'a pas sonné, puis prend l'image tout de suite. */
  const command = (cmd: RunCommand, now: number) => {
    const before = run;
    run = cmd(phases, run, now);
    schedule = resetCueSchedule(phases, before, now);
    pending = pending.filter(({ at }) => at <= now);
    return frame(now);
  };

  /** Retour au premier plan : annule et repart de maintenant. */
  const resync = (now: number) => {
    schedule = resetCueSchedule(phases, run, now);
    pending = pending.filter(({ at }) => at <= now);
    return frame(now);
  };

  return {
    frame,
    command,
    resync,
    steps,
    /** Bips programmés, triés par heure prévue. */
    get pending() {
      return pending.toSorted((a, b) => a.at - b.at);
    },
  };
}

/** Images toutes les `stepMs` de `from` à `to` compris. */
function framesEvery(s: ReturnType<typeof screen>, from: number, to: number, stepMs: number) {
  for (let now = from; now <= to; now += stepMs) s.frame(now);
}

describe('scheduleCues : bips programmés à l’avance', () => {
  it('l’avance est de 500 ms', () => {
    expect(CUE_HORIZON_MS).toBe(500);
  });

  it('rien tant que la course n’est pas partie', () => {
    const s = screen();
    framesEvery(s, T0, T0 + 2_000, 16);
    expect(s.pending).toEqual([]);
  });

  it('au départ : le début de la préparation, tout de suite', () => {
    const s = screen();
    const step = s.command(startRun, T0);
    expect(step.cancelAll).toBe(false);
    expect(step.cues).toEqual([
      { cue: { type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'prep' }, inMs: 0 },
    ]);
  });

  it('un bip est donné jusqu’à 500 ms avant son heure, avec son délai', () => {
    const s = screen();
    s.command(startRun, T0);
    expect(s.frame(T0 + 6_400).cues).toEqual([]);
    expect(s.frame(T0 + 6_600).cues).toEqual([
      { cue: { type: 'countdown', atMs: 7_000, phaseIndex: 0, value: 3 }, inMs: 400 },
    ]);
  });

  it('chaque bip sort une fois, à son heure, à 60 images par seconde', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 61_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual(ALL_CUES_AT);
  });

  it('chaque bip sort une fois, à son heure, avec des images irrégulières', () => {
    const s = screen();
    s.command(startRun, T0);
    // Rythme de 10 à 490 ms, jamais plus que l'avance : aucun trou
    let now = T0;
    for (let i = 0; now < T0 + 61_000; i++) {
      now += 10 + ((i * 97) % 481);
      s.frame(now);
    }
    expect(s.pending.map(({ at }) => at - T0)).toEqual(ALL_CUES_AT);
  });

  it('le bip final est programmé avant la fin, à la fin exacte du déroulé', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 59_000, T0 + 59_600, 100);
    expect(s.pending.at(-1)).toEqual({ cue: { type: 'finish', atMs: 60_000 }, at: T0 + 60_000 });
  });

  it('une image après la fin ne redonne rien', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 60_000, 16);
    const count = s.pending.length;
    framesEvery(s, T0 + 60_016, T0 + 62_000, 16);
    expect(s.pending).toHaveLength(count);
  });
});

describe('scheduleCues : pause et reprise', () => {
  it('pause juste avant un bip : il est annulé et rien ne sort pendant la pause', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 6_800, 16); // le 3 (7 000) est programmé
    s.command(pauseRun, T0 + 6_800);
    framesEvery(s, T0 + 6_816, T0 + 20_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0]);
  });

  it('à la reprise, le bip annulé revient, décalé de la durée de la pause', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 6_800, 16);
    s.command(pauseRun, T0 + 6_800);
    const step = s.command(resumeRun, T0 + 30_000);
    expect(step.cues).toEqual([
      { cue: { type: 'countdown', atMs: 7_000, phaseIndex: 0, value: 3 }, inMs: 200 },
    ]);
    framesEvery(s, T0 + 30_016, T0 + 40_000, 16);
    expect(s.pending.map(({ cue }) => cue.atMs)).toEqual([0, 7_000, 8_000, 9_000, 10_000]);
  });
});

describe('scheduleCues : saut de phase', () => {
  it('phase suivante : le début de la phase atteinte, tout de suite, rien de l’ancienne', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 6_800, 16); // le 3 de la préparation est programmé
    const step = s.command(nextPhase, T0 + 6_800);
    expect(step.cues).toEqual([
      { cue: { type: 'phaseStart', atMs: 10_000, phaseIndex: 1, kind: 'work' }, inMs: 0 },
    ]);
    expect(s.pending.map(({ cue }) => cue.atMs)).toEqual([0, 10_000]);
  });

  it('après le saut, la suite sort à l’heure, décalée d’autant', () => {
    const s = screen();
    s.command(startRun, T0);
    s.command(nextPhase, T0 + 1_000); // travail à 10 000 dans le déroulé, à T0 + 1 000
    framesEvery(s, T0 + 1_016, T0 + 17_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0, 1_000, 16_000]); // alerte à 25 000 - 9 000
  });
});

describe('scheduleCues : retour au premier plan', () => {
  it('trou de plus de 500 ms entre deux images : tout est annulé, aucun bip en retard', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 5_000, 16);
    const step = s.frame(T0 + 28_300); // 23 s sans image : 7 000 à 28 000 jamais programmés
    expect(step.cancelAll).toBe(true);
    expect(step.cues).toEqual([]); // le 2 (28 000) est passé, le 1 (29 000) est à plus de 500 ms
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0]);
  });

  it('après le trou, la suite reprend à l’heure', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 5_000, 16);
    s.frame(T0 + 28_300);
    framesEvery(s, T0 + 28_316, T0 + 31_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0, 29_000, 30_000]);
  });

  it('retour signalé par la page : seuls les bips à venir sont programmés', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 6_700, 16); // le 3 (7 000) est programmé
    const step = s.resync(T0 + 6_900);
    expect(step.cues).toEqual([
      { cue: { type: 'countdown', atMs: 7_000, phaseIndex: 0, value: 3 }, inMs: 100 },
    ]);
    framesEvery(s, T0 + 6_916, T0 + 8_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0, 7_000, 8_000]);
  });
});

describe('scheduleCues : arrêt et « Terminé »', () => {
  it('arrêt : le bip programmé est annulé, et plus rien ne sort', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 6_800, 16);
    s.command(stopRun, T0 + 6_800);
    framesEvery(s, T0 + 6_816, T0 + 70_000, 16);
    expect(s.pending.map(({ at }) => at - T0)).toEqual([0]);
  });

  it('« Terminé » : le bip final tout de suite, une seule fois', () => {
    const s = screen();
    s.command(startRun, T0);
    framesEvery(s, T0 + 16, T0 + 12_000, 16);
    const step = s.command(finishRun, T0 + 12_000);
    expect(step.cues).toEqual([{ cue: { type: 'finish', atMs: 12_000 }, inMs: 0 }]);
    framesEvery(s, T0 + 12_016, T0 + 14_000, 16);
    expect(s.pending.filter(({ cue }) => cue.type === 'finish')).toHaveLength(1);
  });
});
