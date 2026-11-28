import { totalDurationMs } from './compile';
import type { Phase, TimelineState } from './types';

/**
 * Où en est le déroulé à la position `elapsedMs` (bornée entre 0 et la fin).
 * Une frontière appartient à la phase qui commence ; à la fin, la dernière
 * phase reste affichée, à 0.
 */
export function stateAt(phases: readonly Phase[], elapsedMs: number): TimelineState {
  const total = totalDurationMs(phases);
  const position = Math.min(Math.max(elapsedMs, 0), total ?? Infinity);
  const phaseIndex = Math.max(
    phases.findLastIndex((phase) => phase.startMs <= position),
    0,
  );
  const phase = phases[phaseIndex];
  if (!phase) throw new Error('Déroulé vide');
  const phaseElapsedMs = position - phase.startMs;
  const phaseRemainingMs = phase.durationMs === null ? null : phase.durationMs - phaseElapsedMs;
  const displaySeconds =
    phase.counting === 'up' || phaseRemainingMs === null
      ? Math.floor(phaseElapsedMs / 1000)
      : Math.ceil(phaseRemainingMs / 1000);
  return {
    phaseIndex,
    phase,
    elapsedMs: position,
    phaseElapsedMs,
    phaseRemainingMs,
    displaySeconds,
    progress: total === null ? null : total === 0 ? 1 : position / total,
    finished: total !== null && position >= total,
  };
}
