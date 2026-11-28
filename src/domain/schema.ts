import { z } from 'zod';
import type { TimerDefinition } from './types';

/** Version du format de fichier des chronos (stockage local et export). */
export const TIMER_FILE_VERSION = 1;

const MAX_SECONDS = 3 * 3600;
const MAX_COUNT = 999;

const seconds = z.number().int().min(0).max(MAX_SECONDS);
const positiveSeconds = seconds.min(1);
const count = z.number().int().min(1).max(MAX_COUNT);

const base = {
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  prepSeconds: seconds,
  endWarningSeconds: seconds,
};

/** Une définition de chrono (secondes entières, au moins 1 tour, travail d'au moins 1 s). */
export const timerDefinitionSchema: z.ZodType<TimerDefinition> = z.discriminatedUnion('type', [
  z.object({
    ...base,
    type: z.literal('interval'),
    workSeconds: positiveSeconds,
    restSeconds: seconds,
    rounds: count,
    sets: count,
    setRestSeconds: seconds,
    cooldownSeconds: seconds,
  }),
  z.object({
    ...base,
    type: z.literal('boxing'),
    roundSeconds: positiveSeconds,
    restSeconds: seconds,
    rounds: count,
  }),
  z.object({ ...base, type: z.literal('emom'), intervalSeconds: positiveSeconds, intervals: count }),
  z.object({ ...base, type: z.literal('amrap'), durationSeconds: positiveSeconds }),
  z.object({ ...base, type: z.literal('forTime'), capSeconds: positiveSeconds.nullable() }),
]);

/** Le fichier : `{ version: 1, timers: [...] }`. */
export const timerFileSchema = z.object({
  version: z.literal(TIMER_FILE_VERSION),
  timers: z.array(timerDefinitionSchema),
});

export type ParseTimerFileResult = { ok: true; timers: TimerDefinition[] } | { ok: false; error: string };

/**
 * Lit un fichier de chronos (texte JSON). Tout ou rien : un seul chrono
 * invalide fait refuser le fichier entier.
 */
export function parseTimerFile(text: string): ParseTimerFileResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Fichier illisible : ce n’est pas du JSON.' };
  }
  const result = timerFileSchema.safeParse(raw);
  if (result.success) return { ok: true, timers: result.data.timers };
  const issue = result.error.issues[0];
  if (issue?.path[0] === 'version') return { ok: false, error: 'Version de fichier inconnue.' };
  const where = issue?.path.length ? ` (${issue.path.join('.')})` : '';
  return { ok: false, error: `Fichier de chronos invalide${where}.` };
}

/** Écrit un fichier de chronos lisible par `parseTimerFile`. */
export function serializeTimerFile(timers: readonly TimerDefinition[]): string {
  return JSON.stringify({ version: TIMER_FILE_VERSION, timers }, null, 2);
}
