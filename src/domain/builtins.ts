import type { TimerDefinition, TimerType } from './types';

type DefinitionOf<T extends TimerType> = Extract<TimerDefinition, { type: T }>;

/** Les 7 modèles fournis à la première ouverture (PLAN.md § 4). Identifiants stables. */
export const BUILT_IN_TIMERS: readonly TimerDefinition[] = Object.freeze([
  {
    id: 'builtin-tabata',
    name: 'Tabata 20/10 × 8',
    type: 'interval',
    prepSeconds: 10,
    endWarningSeconds: 0,
    workSeconds: 20,
    restSeconds: 10,
    rounds: 8,
    sets: 1,
    setRestSeconds: 0,
    cooldownSeconds: 0,
  },
  {
    id: 'builtin-boxe-3-1',
    name: 'Boxe 3’ / 1’ × 6',
    type: 'boxing',
    prepSeconds: 10,
    endWarningSeconds: 10,
    roundSeconds: 180,
    restSeconds: 60,
    rounds: 6,
  },
  {
    id: 'builtin-boxe-2-1',
    name: 'Boxe 2’ / 1’ × 8',
    type: 'boxing',
    prepSeconds: 10,
    endWarningSeconds: 10,
    roundSeconds: 120,
    restSeconds: 60,
    rounds: 8,
  },
  {
    id: 'builtin-emom-10',
    name: 'EMOM 10’',
    type: 'emom',
    prepSeconds: 10,
    endWarningSeconds: 0,
    intervalSeconds: 60,
    intervals: 10,
  },
  {
    id: 'builtin-amrap-12',
    name: 'AMRAP 12’',
    type: 'amrap',
    prepSeconds: 10,
    endWarningSeconds: 60,
    durationSeconds: 720,
  },
  {
    id: 'builtin-fortime-15',
    name: 'For Time plafond 15’',
    type: 'forTime',
    prepSeconds: 10,
    endWarningSeconds: 60,
    capSeconds: 900,
  },
  {
    id: 'builtin-intervalles-40-20',
    name: 'Intervalles 40/20 × 10',
    type: 'interval',
    prepSeconds: 10,
    endWarningSeconds: 0,
    workSeconds: 40,
    restSeconds: 20,
    rounds: 10,
    sets: 1,
    setRestSeconds: 0,
    cooldownSeconds: 0,
  },
] satisfies TimerDefinition[]);

// Réglages par défaut ; l'identifiant est donné par createDefinition.
const DEFAULTS: { [T in TimerType]: DefinitionOf<T> } = {
  interval: {
    id: '',
    type: 'interval',
    name: 'Intervalles',
    prepSeconds: 10,
    endWarningSeconds: 0,
    workSeconds: 40,
    restSeconds: 20,
    rounds: 10,
    sets: 1,
    setRestSeconds: 60,
    cooldownSeconds: 0,
  },
  boxing: {
    id: '',
    type: 'boxing',
    name: 'Boxe',
    prepSeconds: 10,
    endWarningSeconds: 10,
    roundSeconds: 180,
    restSeconds: 60,
    rounds: 6,
  },
  emom: {
    id: '',
    type: 'emom',
    name: 'EMOM',
    prepSeconds: 10,
    endWarningSeconds: 0,
    intervalSeconds: 60,
    intervals: 10,
  },
  amrap: {
    id: '',
    type: 'amrap',
    name: 'AMRAP',
    prepSeconds: 10,
    endWarningSeconds: 60,
    durationSeconds: 720,
  },
  forTime: {
    id: '',
    type: 'forTime',
    name: 'For Time',
    prepSeconds: 10,
    endWarningSeconds: 60,
    capSeconds: 900,
  },
};

/** Nouveau chrono d'un type, avec ses réglages par défaut (éditeur, lot 2). */
export function createDefinition<T extends TimerType>(type: T, id: string): DefinitionOf<T> {
  const defaults: DefinitionOf<T> = DEFAULTS[type];
  return { ...defaults, id };
}
