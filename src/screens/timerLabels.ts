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

/** « × 6 », « x6 », « X 6 »... en début de nom ou après une espace (jamais « Max6 »). */
const COUNT_IN_NAME = /(^|\s)([×xX] ?)(\d+)(?!\d)/g;

/**
 * Le nombre de tours écrit dans le nom suit le réglage : « Boxe 3’ / 1’ × 6 »
 * devient « × 4 » quand Johan passe à 4 rounds. Seul un nombre égal à
 * l'ancien réglage bouge (le dernier s'il y en a plusieurs) ; sinon le nom
 * reste tel quel.
 */
export function renameCount(name: string, from: number, to: number): string {
  let target: { at: number; length: number } | null = null;
  for (const match of name.matchAll(COUNT_IN_NAME)) {
    const [, before = '', sign = '', digits = ''] = match;
    if (Number(digits) === from)
      target = { at: match.index + before.length + sign.length, length: digits.length };
  }
  if (!target) return name;
  return name.slice(0, target.at) + String(to) + name.slice(target.at + target.length);
}

/** Le nombre de tours d'un chrono (rounds, ou intervalles d'un EMOM) ; null s'il n'en a pas. */
export function countOf(definition: TimerDefinition): number | null {
  switch (definition.type) {
    case 'interval':
    case 'boxing':
      return definition.rounds;
    case 'emom':
      return definition.intervals;
    default:
      return null;
  }
}
