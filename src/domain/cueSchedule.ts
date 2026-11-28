import { cuesBetween } from './cues';
import { snapshot } from './run';
import type { Cue, Phase, RunSnapshot, RunState } from './types';

/**
 * Avance des bips programmés sur l'horloge audio (décision de Johan du
 * 28/11/2026). Elle reste sous `MAX_CUE_LATENESS_MS` : `cuesBetween` garde
 * ainsi tous les bips de la fenêtre.
 */
export const CUE_HORIZON_MS = 500;

/** Où en est la programmation des bips d'une course. */
export interface CueSchedule {
  /** Image (projetée) jusqu'à laquelle les bips sont programmés ; null : rien encore. */
  scheduledUntil: RunSnapshot | null;
  /** Heure de la dernière image ; null avant la première. */
  lastFrameMs: number | null;
}

/** Un bip à programmer dans `inMs` (négatif : légèrement en retard, à jouer tout de suite). */
export interface ScheduledCue {
  cue: Cue;
  inMs: number;
}

export interface CueStep {
  schedule: CueSchedule;
  /** true : annuler d'abord tous les bips déjà programmés (trou d'images). */
  cancelAll: boolean;
  cues: ScheduledCue[];
}

export function createCueSchedule(): CueSchedule {
  return { scheduledUntil: null, lastFrameMs: null };
}

/**
 * Repart de l'image de `before` à `nowMs`, après que l'écran a annulé tous les
 * bips programmés. Après une commande, `before` est la course d'avant la
 * commande : le début de la phase atteinte par un saut sort alors tout de
 * suite. Au retour au premier plan, c'est la course telle quelle : seuls les
 * bips à venir sortiront.
 */
export function resetCueSchedule(phases: readonly Phase[], before: RunState, nowMs: number): CueSchedule {
  return { scheduledUntil: snapshot(phases, before, nowMs), lastFrameMs: nowMs };
}

/**
 * À chaque image : les bips des `CUE_HORIZON_MS` prochaines ms, chacun une
 * seule fois, avec son délai. Après un trou de plus de `CUE_HORIZON_MS`
 * (app revenue du fond), tout est annulé et on repart de maintenant : aucun
 * bip en retard.
 */
export function scheduleCues(
  phases: readonly Phase[],
  schedule: CueSchedule,
  run: RunState,
  nowMs: number,
): CueStep {
  const gap = schedule.lastFrameMs !== null && nowMs - schedule.lastFrameMs > CUE_HORIZON_MS;
  const current = snapshot(phases, run, nowMs);
  const from = gap || schedule.scheduledUntil === null ? current : schedule.scheduledUntil;
  const horizon = snapshot(phases, run, nowMs + CUE_HORIZON_MS);
  const cues = cuesBetween(phases, from, horizon).map((cue) => ({ cue, inMs: cue.atMs - current.elapsedMs }));
  return { schedule: { scheduledUntil: horizon, lastFrameMs: nowMs }, cancelAll: gap, cues };
}
