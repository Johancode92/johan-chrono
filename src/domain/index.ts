/**
 * Moteur des chronos : API publique pour les lots 2 (bibliothèque, éditeur)
 * et 3 (écran de course, sons). TypeScript pur : ni React, ni API du
 * navigateur ; l'heure (ms, ex. `performance.now()` ou `Date.now()`) entre
 * toujours en paramètre. Les définitions sont en secondes, le moteur en ms.
 *
 * Boucle type de l'écran de course (lot 3) :
 *
 *   const phases = compile(definition);
 *   let run = createRun();
 *   let prev = snapshot(phases, run, now());
 *   // commande : run = startRun(phases, run, now()) — idem pause, saut, tap...
 *   // à chaque image :
 *   const current = snapshot(phases, run, now());
 *   for (const cue of cuesBetween(phases, prev, current)) play(cue); // un son par cue.type
 *   prev = current;
 *   // fin : current.status === 'finished' → summarize(phases, run, now())
 *
 * Après une commande, prendre l'image tout de suite (comme ci-dessus) : le bip
 * de début de la phase atteinte sort à cette image.
 */

// Types : définitions, phases, état de course, signaux, résumé
export type * from './types';

// Définition → déroulé
/** `compile(definition): Phase[]` — suite de phases, préparation comprise, sans phase de 0 s. */
export { compile, totalDurationMs } from './compile';
/** `stateAt(phases, elapsedMs): TimelineState` — phase, restant/écoulé, chiffre affiché, progression, fin. */
export { stateAt } from './stateAt';

// Course : état et commandes pures `(phases, run, nowMs) => RunState`
export {
  createRun,
  startRun,
  pauseRun,
  resumeRun,
  stopRun,
  finishRun,
  nextPhase,
  previousPhase,
  tapLap,
  snapshot,
  RESTART_PHASE_AFTER_MS,
  LAP_DEBOUNCE_MS,
  type RunCommand,
} from './run';

// Signaux sonores entre deux images
export { cuesBetween, MAX_CUE_LATENESS_MS } from './cues';

// Bips programmés à l'avance sur l'horloge audio (écran de course)
/** `scheduleCues` à chaque image, `resetCueSchedule` après une commande ou un retour au premier plan. */
export {
  CUE_HORIZON_MS,
  createCueSchedule,
  resetCueSchedule,
  scheduleCues,
  type CueSchedule,
  type CueStep,
  type ScheduledCue,
} from './cueSchedule';

// Résumé de fin
export { summarize } from './summary';

// Stockage et import (zod)
export {
  TIMER_FILE_VERSION,
  timerDefinitionSchema,
  timerFileSchema,
  parseTimerFile,
  serializeTimerFile,
  type ParseTimerFileResult,
} from './schema';

// Bibliothèque (lot 2) : lecture tolérante du stockage, opérations sur la liste
export {
  readLibrary,
  upsertTimer,
  removeTimer,
  duplicateTimer,
  mergeTimers,
  restoreBuiltIns,
  type LibraryRead,
} from './library';

// Modèles fournis et réglages par défaut
export { BUILT_IN_TIMERS, createDefinition } from './builtins';

// Affichage
export { formatClock } from './format';
