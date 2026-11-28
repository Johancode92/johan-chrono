import { totalDurationMs } from './compile';
import { stateAt } from './stateAt';
import type { Phase, RunSnapshot, RunState } from './types';

/** Phase précédente : au-delà de ce temps dans la phase, on la recommence (décision de Johan). */
export const RESTART_PHASE_AFTER_MS = 3_000;
/** Un tap moins de 2 s après le précédent ne compte pas (décision de Johan). */
export const LAP_DEBOUNCE_MS = 2_000;

/** Commande de course : rend un nouvel état, ou le même si elle est hors de propos. */
export type RunCommand = (phases: readonly Phase[], run: RunState, nowMs: number) => RunState;

/** Course prête, pas encore partie. */
export function createRun(): RunState {
  return { status: 'ready', positionMs: 0, anchorAt: null, segment: 0, segmentStartMs: 0, laps: [] };
}

/** Position à l'heure `nowMs`, bornée à la fin du déroulé. */
function positionAt(phases: readonly Phase[], run: RunState, nowMs: number): number {
  const raw =
    run.status === 'running' && run.anchorAt !== null
      ? run.positionMs + (nowMs - run.anchorAt)
      : run.positionMs;
  const total = totalDurationMs(phases);
  return total === null ? raw : Math.min(raw, total);
}

/** Recale une course en marche sur `nowMs` ; la déclare finie si la fin est atteinte. */
function settle(phases: readonly Phase[], run: RunState, nowMs: number): RunState {
  if (run.status !== 'running') return run;
  const positionMs = positionAt(phases, run, nowMs);
  const total = totalDurationMs(phases);
  if (total !== null && positionMs >= total)
    return { ...run, status: 'finished', positionMs, anchorAt: null };
  return { ...run, positionMs, anchorAt: nowMs };
}

const isActive = (run: RunState) => run.status === 'running' || run.status === 'paused';

/** Place la course au début d'un nouveau segment ; efface les tours d'après la cible. */
function jump(run: RunState, targetMs: number, nowMs: number): RunState {
  return {
    ...run,
    positionMs: targetMs,
    anchorAt: run.status === 'running' ? nowMs : null,
    segment: run.segment + 1,
    segmentStartMs: targetMs,
    laps: run.laps.filter((lap) => lap <= targetMs),
  };
}

export const startRun: RunCommand = (_phases, run, nowMs) =>
  run.status === 'ready' ? { ...run, status: 'running', anchorAt: nowMs, segment: run.segment + 1 } : run;

export const pauseRun: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  return settled.status === 'running' ? { ...settled, status: 'paused', anchorAt: null } : settled;
};

export const resumeRun: RunCommand = (_phases, run, nowMs) =>
  run.status === 'paused' ? { ...run, status: 'running', anchorAt: nowMs } : run;

/** Arrêt : abandon, sans bip final. */
export const stopRun: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  return isActive(settled) ? { ...settled, status: 'stopped', anchorAt: null } : settled;
};

/** « Terminé » : fin voulue à la position atteinte, avec bip final. */
export const finishRun: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  return isActive(settled) ? { ...settled, status: 'finished', anchorAt: null } : settled;
};

/** Début de la phase suivante ; sur la dernière phase, « Terminé ». */
export const nextPhase: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  if (!isActive(settled)) return settled;
  const next = phases[stateAt(phases, settled.positionMs).phaseIndex + 1];
  return next ? jump(settled, next.startMs, nowMs) : finishRun(phases, settled, nowMs);
};

/** Début de la phase en cours si on y est depuis plus de 3 s, sinon début de la phase d'avant. */
export const previousPhase: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  if (!isActive(settled)) return settled;
  const { phase, phaseIndex, phaseElapsedMs } = stateAt(phases, settled.positionMs);
  const target =
    phaseElapsedMs > RESTART_PHASE_AFTER_MS ? phase : (phases[Math.max(phaseIndex - 1, 0)] ?? phase);
  return jump(settled, target.startMs, nowMs);
};

/** Tour tapé : compte seulement en marche, pendant un travail d'AMRAP ou de For Time, 2 s après le précédent. */
export const tapLap: RunCommand = (phases, run, nowMs) => {
  const settled = settle(phases, run, nowMs);
  if (settled.status !== 'running') return run;
  const position = settled.positionMs;
  if (!stateAt(phases, position).phase.tapLaps) return run;
  const last = run.laps.at(-1);
  if (last !== undefined && position - last < LAP_DEBOUNCE_MS) return run;
  return { ...run, laps: [...run.laps, position] };
};

/** Image de la course à l'heure `nowMs` : lecture du déroulé et statut effectif. */
export function snapshot(phases: readonly Phase[], run: RunState, nowMs: number): RunSnapshot {
  const state = stateAt(phases, positionAt(phases, run, nowMs));
  return {
    ...state,
    status: run.status === 'running' && state.finished ? 'finished' : run.status,
    segment: run.segment,
    segmentStartMs: run.segmentStartMs,
  };
}
