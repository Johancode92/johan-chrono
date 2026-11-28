import type { Phase, PhaseKind, TimerDefinition } from './types';

const LABELS: Record<PhaseKind, string> = {
  prep: 'PRÉPA',
  work: 'TRAVAIL',
  rest: 'REPOS',
  setRest: 'REPOS',
  cooldown: 'RETOUR AU CALME',
};

/** Une phase avant placement sur le déroulé. `seconds: null` : sans fin (For Time sans plafond). */
interface Step {
  kind: PhaseKind;
  seconds: number | null;
  round: number;
  set: number;
  label?: string;
  counting?: Phase['counting'];
  tapLaps?: boolean;
}

interface Plan {
  totalRounds: number;
  totalSets: number;
  steps: Step[];
}

function intervalPlan(def: Extract<TimerDefinition, { type: 'interval' }>): Plan {
  const steps: Step[] = [];
  for (let set = 1; set <= def.sets; set++) {
    for (let round = 1; round <= def.rounds; round++) {
      steps.push({ kind: 'work', seconds: def.workSeconds, round, set });
      if (round < def.rounds) steps.push({ kind: 'rest', seconds: def.restSeconds, round: round + 1, set });
    }
    if (set < def.sets) steps.push({ kind: 'setRest', seconds: def.setRestSeconds, round: 1, set: set + 1 });
  }
  steps.push({ kind: 'cooldown', seconds: def.cooldownSeconds, round: def.rounds, set: def.sets });
  return { totalRounds: def.rounds, totalSets: def.sets, steps };
}

function boxingPlan(def: Extract<TimerDefinition, { type: 'boxing' }>): Plan {
  const steps: Step[] = [];
  for (let round = 1; round <= def.rounds; round++) {
    steps.push({ kind: 'work', label: 'ROUND', seconds: def.roundSeconds, round, set: 1 });
    if (round < def.rounds) steps.push({ kind: 'rest', seconds: def.restSeconds, round: round + 1, set: 1 });
  }
  return { totalRounds: def.rounds, totalSets: 1, steps };
}

function plan(def: TimerDefinition): Plan {
  switch (def.type) {
    case 'interval':
      return intervalPlan(def);
    case 'boxing':
      return boxingPlan(def);
    case 'emom':
      return {
        totalRounds: def.intervals,
        totalSets: 1,
        steps: Array.from({ length: def.intervals }, (_, i) => ({
          kind: 'work' as const,
          seconds: def.intervalSeconds,
          round: i + 1,
          set: 1,
        })),
      };
    case 'amrap':
      return {
        totalRounds: 1,
        totalSets: 1,
        steps: [{ kind: 'work', seconds: def.durationSeconds, round: 1, set: 1, tapLaps: true }],
      };
    case 'forTime':
      return {
        totalRounds: 1,
        totalSets: 1,
        steps: [{ kind: 'work', seconds: def.capSeconds, round: 1, set: 1, counting: 'up', tapLaps: true }],
      };
  }
}

/**
 * Déroulé d'un chrono : préparation, puis les phases du type. Une phase de 0 s
 * n'existe pas ; pas de repos après le dernier tour d'une série.
 */
export function compile(definition: TimerDefinition): Phase[] {
  const { totalRounds, totalSets, steps } = plan(definition);
  const all: Step[] = [{ kind: 'prep', seconds: definition.prepSeconds, round: 1, set: 1 }, ...steps];
  const phases: Phase[] = [];
  let startMs = 0;
  for (const step of all) {
    if (step.seconds === 0) continue;
    const durationMs = step.seconds === null ? null : step.seconds * 1000;
    phases.push({
      kind: step.kind,
      label: step.label ?? LABELS[step.kind],
      startMs,
      durationMs,
      counting: step.counting ?? 'down',
      round: step.round,
      totalRounds,
      set: step.set,
      totalSets,
      endWarningMs: step.kind === 'work' ? definition.endWarningSeconds * 1000 : 0,
      tapLaps: step.tapLaps ?? false,
    });
    startMs += durationMs ?? 0;
  }
  return phases;
}

/** Durée totale du déroulé, préparation comprise ; null si une phase n'a pas de fin. */
export function totalDurationMs(phases: readonly Phase[]): number | null {
  let total = 0;
  for (const phase of phases) {
    if (phase.durationMs === null) return null;
    total += phase.durationMs;
  }
  return total;
}
