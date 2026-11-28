import { totalDurationMs } from './compile';
import type { Cue, CueType, Phase, RunSnapshot } from './types';

/** Un bip en retard de plus d'1 s (retour de l'arrière-plan) est jeté (décision de Johan). */
export const MAX_CUE_LATENESS_MS = 1_000;

const ORDER: Record<CueType, number> = { phaseStart: 0, endWarning: 1, countdown: 2, finish: 3 };
const COUNTDOWN = [3, 2, 1] as const;

/** Tous les bips placés sur le déroulé (le bip final, lui, dépend de la course). */
function timelineCues(phases: readonly Phase[]): Cue[] {
  const cues: Cue[] = [];
  phases.forEach((phase, phaseIndex) => {
    const start = phase.startMs;
    cues.push({ type: 'phaseStart', atMs: start, phaseIndex, kind: phase.kind });
    if (phase.durationMs === null) return;
    const end = start + phase.durationMs;
    if (phase.endWarningMs > 0 && end - phase.endWarningMs > start) {
      cues.push({ type: 'endWarning', atMs: end - phase.endWarningMs, phaseIndex });
    }
    for (const value of COUNTDOWN) {
      if (end - value * 1000 > start)
        cues.push({ type: 'countdown', atMs: end - value * 1000, phaseIndex, value });
    }
  });
  return cues.toSorted((a, b) => a.atMs - b.atMs || ORDER[a.type] - ORDER[b.type]);
}

/**
 * Bips à jouer entre deux images de la même course. Dans un même segment :
 * ceux de l'intervalle ]prev, now]. Après un départ ou un saut de phase :
 * ceux de [début du segment, now], donc le début de la phase atteinte.
 * Les bips en retard de plus d'1 s sont jetés ; le bip final sort toujours,
 * une fois, quand la course devient finie. Rien avant le départ ni après l'arrêt.
 */
export function cuesBetween(phases: readonly Phase[], prev: RunSnapshot, now: RunSnapshot): Cue[] {
  if (now.status === 'ready' || now.status === 'stopped') return [];
  const from = prev.segment === now.segment ? prev.elapsedMs : now.segmentStartMs;
  const includeFrom = prev.segment !== now.segment;
  const total = totalDurationMs(phases) ?? Infinity;
  const cues = timelineCues(phases).filter(
    ({ atMs }) =>
      (includeFrom ? atMs >= from : atMs > from) &&
      atMs <= now.elapsedMs &&
      atMs < total &&
      now.elapsedMs - atMs < MAX_CUE_LATENESS_MS,
  );
  if (now.status === 'finished' && prev.status !== 'finished')
    cues.push({ type: 'finish', atMs: now.elapsedMs });
  return cues;
}
