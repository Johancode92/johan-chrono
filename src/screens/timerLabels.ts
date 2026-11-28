import { compile, formatClock, totalDurationMs, type TimerDefinition, type TimerType } from '../domain';

export const TYPE_LABELS: Record<TimerType, string> = {
  interval: 'Intervalles',
  boxing: 'Boxe',
  emom: 'EMOM',
  amrap: 'AMRAP',
  forTime: 'For Time',
};

export const TIMER_TYPES = Object.keys(TYPE_LABELS) as TimerType[];

/** Durée totale calculée par le moteur, préparation comprise (« sans fin » : For Time sans plafond). */
export function totalLabel(definition: TimerDefinition): string {
  const ms = totalDurationMs(compile(definition));
  return ms === null ? 'sans fin' : formatClock(ms / 1000);
}
