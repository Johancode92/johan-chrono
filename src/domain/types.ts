/**
 * Types publics du moteur des chronos. Toutes les durées des définitions sont
 * en secondes entières (réglages de l'éditeur) ; toutes celles du moteur sont
 * en millisecondes.
 */

/** Réglages communs à tous les chronos. */
interface TimerBase {
  /** Identifiant stable (stockage, « Remettre les modèles »). */
  id: string;
  name: string;
  /** Préparation avant le premier travail ; 0 = sans. */
  prepSeconds: number;
  /** Alerte N s avant la fin de chaque travail ; 0 = sans. */
  endWarningSeconds: number;
}

/** Intervalles (Tabata = 20/10 × 8). */
export interface IntervalDefinition extends TimerBase {
  type: 'interval';
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  sets: number;
  setRestSeconds: number;
  /** Retour au calme en fin de séance ; 0 = sans. */
  cooldownSeconds: number;
}

export interface BoxingDefinition extends TimerBase {
  type: 'boxing';
  roundSeconds: number;
  restSeconds: number;
  rounds: number;
}

export interface EmomDefinition extends TimerBase {
  type: 'emom';
  intervalSeconds: number;
  intervals: number;
}

export interface AmrapDefinition extends TimerBase {
  type: 'amrap';
  durationSeconds: number;
}

export interface ForTimeDefinition extends TimerBase {
  type: 'forTime';
  /** Plafond (time cap) ; null = sans plafond. */
  capSeconds: number | null;
}

export type TimerDefinition =
  IntervalDefinition | BoxingDefinition | EmomDefinition | AmrapDefinition | ForTimeDefinition;

export type TimerType = TimerDefinition['type'];

/** Nature d'une phase : le lot 3 en tire la couleur. */
export type PhaseKind = 'prep' | 'work' | 'rest' | 'setRest' | 'cooldown';

/** Une phase du déroulé, produite par `compile`. */
export interface Phase {
  kind: PhaseKind;
  /** Libellé affiché : PRÉPA, TRAVAIL, ROUND, REPOS, RETOUR AU CALME. */
  label: string;
  /** Position du début de la phase dans le déroulé. */
  startMs: number;
  /** null : For Time sans plafond (la phase ne finit pas toute seule). */
  durationMs: number | null;
  /** 'up' : le chiffre affiché monte (travail du For Time). */
  counting: 'down' | 'up';
  /** Tour et série affichés ; au repos et en préparation, ceux à venir. */
  round: number;
  totalRounds: number;
  set: number;
  totalSets: number;
  /** Alerte de fin, en ms avant la fin de la phase ; 0 = sans. */
  endWarningMs: number;
  /** true : les taps comptent des tours (travail d'un AMRAP ou d'un For Time). */
  tapLaps: boolean;
}

/** Lecture du déroulé à une position donnée, par `stateAt`. */
export interface TimelineState {
  phaseIndex: number;
  phase: Phase;
  /** Position dans le déroulé, bornée entre 0 et la fin. */
  elapsedMs: number;
  phaseElapsedMs: number;
  /** null : For Time sans plafond. */
  phaseRemainingMs: number | null;
  /** Chiffre à afficher : restant arrondi au-dessus, ou écoulé arrondi au-dessous si la phase monte. */
  displaySeconds: number;
  /** De 0 à 1 ; null sans durée totale. */
  progress: number | null;
  /** La position a atteint la fin du déroulé. */
  finished: boolean;
}

export type RunStatus = 'ready' | 'running' | 'paused' | 'finished' | 'stopped';

/**
 * État de course. Ne se modifie que par les commandes (`startRun`...), qui
 * rendent un nouvel état. Les champs sont lus par le moteur ; le lot 3 les
 * conserve tels quels (ils survivent à un `JSON.stringify`).
 */
export interface RunState {
  status: RunStatus;
  /** Position au moment `anchorAt`. */
  positionMs: number;
  /** Heure (ms) à laquelle la position valait `positionMs` ; null hors marche. */
  anchorAt: number | null;
  /** Numéro du segment : il change à chaque départ ou saut de phase. */
  segment: number;
  /** Position de départ du segment en cours. */
  segmentStartMs: number;
  /** Positions des tours tapés, croissantes. */
  laps: readonly number[];
}

/** Une image de la course à une heure donnée, par `snapshot`. */
export interface RunSnapshot extends TimelineState {
  /** Statut effectif : 'finished' dès que la fin est atteinte. */
  status: RunStatus;
  segment: number;
  segmentStartMs: number;
}

/** Un signal sonore. `atMs` : sa position dans le déroulé. */
export type Cue =
  | { type: 'phaseStart'; atMs: number; phaseIndex: number; kind: PhaseKind }
  | { type: 'countdown'; atMs: number; phaseIndex: number; value: 3 | 2 | 1 }
  | { type: 'endWarning'; atMs: number; phaseIndex: number }
  | { type: 'finish'; atMs: number };

export type CueType = Cue['type'];

export interface Lap {
  /** Numéro du tour, à partir de 1. */
  number: number;
  /** Temps depuis le début du travail. */
  atMs: number;
  /** Durée du tour (depuis le tour précédent ou le début du travail). */
  splitMs: number;
}

/** Résumé d'une course, par `summarize`. */
export interface RunSummary {
  status: RunStatus;
  /** Position atteinte, préparation exclue ; un saut compte comme passé. */
  durationMs: number;
  laps: Lap[];
  /** For Time fini par son plafond. */
  timeCapped: boolean;
}
