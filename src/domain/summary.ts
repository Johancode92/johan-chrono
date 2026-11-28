import { snapshot } from './run';
import type { Phase, RunState, RunSummary } from './types';

/**
 * Résumé de la course à l'heure `nowMs` (en cours de route ou à la fin) :
 * durée atteinte hors préparation, tours et temps intermédiaires mesurés
 * depuis le début du travail.
 */
export function summarize(phases: readonly Phase[], run: RunState, nowMs: number): RunSummary {
  const snap = snapshot(phases, run, nowMs);
  const first = phases[0];
  const workStartMs = first?.kind === 'prep' ? (first.durationMs ?? 0) : 0;
  const last = phases.at(-1);
  return {
    status: snap.status,
    durationMs: Math.max(snap.elapsedMs - workStartMs, 0),
    laps: run.laps.map((positionMs, i) => ({
      number: i + 1,
      atMs: positionMs - workStartMs,
      splitMs: positionMs - (run.laps[i - 1] ?? workStartMs),
    })),
    timeCapped:
      snap.status === 'finished' && snap.finished && last?.counting === 'up' && last.durationMs !== null,
  };
}
