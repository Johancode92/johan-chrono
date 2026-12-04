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

/** Le nom du compteur de tours, comme dans l'éditeur ; null si le chrono n'en a pas. */
export function countLabel(definition: TimerDefinition): string | null {
  switch (definition.type) {
    case 'interval':
      return 'Tours';
    case 'boxing':
      return 'Rounds';
    case 'emom':
      return 'Intervalles';
    default:
      return null;
  }
}

/**
 * Durées écrites dans le nom : « 3’ », « 2’30 », « 30” » (apostrophes droites
 * acceptées). Jamais collées à un chiffre ou à un autre signe de durée.
 */
const TIME_IN_NAME = /(?<![\d’'′”"″])(\d+)(?:([’'′])(\d{2})?|([”"″]))(?![\d’'′”"″])/g;

/** « 3’ », « 2’30 » ou « 30” » ; `straight` : apostrophes droites, comme Johan les a tapées. */
function formatNameTime(seconds: number, straight: boolean): string {
  const [minuteSign, secondSign] = straight ? ["'", '"'] : ['’', '”'];
  if (seconds < 60) return `${seconds}${secondSign}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}${minuteSign}${rest === 0 ? '' : String(rest).padStart(2, '0')}`;
}

/** Les durées qu'un nom écrit, dans l'ordre : « Boxe 3’ / 1’ » = round puis repos. */
function timesOf(definition: TimerDefinition): (number | null)[] {
  switch (definition.type) {
    case 'boxing':
      return [definition.roundSeconds, definition.restSeconds];
    case 'emom':
      return [definition.intervals * definition.intervalSeconds];
    case 'amrap':
      return [definition.durationSeconds];
    case 'forTime':
      return [definition.capSeconds];
    case 'interval':
      return [];
  }
}

/** La n-ième durée du nom suit le n-ième réglage, si elle valait l'ancien. */
function renameTimes(name: string, before: (number | null)[], after: (number | null)[]): string {
  const tokens = [...name.matchAll(TIME_IN_NAME)].slice(0, before.length);
  // De droite à gauche : les positions des durées précédentes restent justes
  return tokens.reduceRight((result, match, i) => {
    const [text, amount = '', minuteSign, seconds, secondsSign] = match;
    const value = secondsSign ? Number(amount) : Number(amount) * 60 + Number(seconds ?? 0);
    const [from, to] = [before[i], after[i]];
    if (to == null || from !== value || from === to) return result;
    const straight = minuteSign === "'" || secondsSign === '"';
    return (
      result.slice(0, match.index) + formatNameTime(to, straight) + result.slice(match.index + text.length)
    );
  }, name);
}

/** « 20/10 » d'un chrono d'intervalles : travail/repos en secondes. */
const WORK_REST_IN_NAME = /(?<!\d)(\d+)( ?\/ ?)(\d+)(?!\d)/;

function renameWorkRest(name: string, before: TimerDefinition, after: TimerDefinition): string {
  if (before.type !== 'interval' || after.type !== 'interval') return name;
  const match = WORK_REST_IN_NAME.exec(name);
  if (!match) return name;
  const [text, work = '', slash = '', rest = ''] = match;
  if (Number(work) !== before.workSeconds || Number(rest) !== before.restSeconds) return name;
  return (
    name.slice(0, match.index) +
    `${after.workSeconds}${slash}${after.restSeconds}` +
    name.slice(match.index + text.length)
  );
}

/**
 * Le nom suit les réglages qu'il écrit (demande de Johan, 04/12/2026) :
 * nombre de tours (« × 6 »), durées (« 3’ / 1’ », « 12’ ») et « travail/repos »
 * des intervalles (« 20/10 »). Ce qui ne correspond pas à l'ancien réglage ne
 * bouge pas ; au changement de type, le nom reste tel quel.
 */
export function renameForSettings(before: TimerDefinition, after: TimerDefinition): string {
  if (before.type !== after.type) return after.name;
  let name = after.name;
  const [fromCount, toCount] = [countOf(before), countOf(after)];
  if (fromCount !== null && toCount !== null && fromCount !== toCount) {
    name = renameCount(name, fromCount, toCount);
  }
  name = renameWorkRest(name, before, after);
  return renameTimes(name, timesOf(before), timesOf(after));
}

/** Le même chrono avec un autre nombre de tours, nom compris ; tel quel s'il n'a pas de tours. */
export function withCount(definition: TimerDefinition, count: number): TimerDefinition {
  if (countOf(definition) === null || countOf(definition) === count) return definition;
  const next =
    definition.type === 'emom' ? { ...definition, intervals: count } : { ...definition, rounds: count };
  return { ...next, name: renameForSettings(definition, next as TimerDefinition) } as TimerDefinition;
}
