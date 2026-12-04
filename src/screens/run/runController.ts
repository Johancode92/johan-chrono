import {
  compile,
  createCueSchedule,
  createRun,
  finishRun,
  nextPhase,
  pauseRun,
  previousPhase,
  resetCueSchedule,
  resumeRun,
  scheduleCues,
  snapshot,
  startRun,
  stopRun,
  summarize,
  tapLap,
  type CueSchedule,
  type Phase,
  type RunCommand,
  type RunSnapshot,
  type RunState,
  type RunSummary,
  type TimerDefinition,
} from '../../domain';
import { loadSettings } from '../../services/settings';
import { sound as defaultSound, type SoundPlayer } from '../../services/sound';
import { wakeLock as defaultWakeLock, type ScreenWakeLock } from '../../services/wakeLock';
import { soundForCue } from './cueSound';

/**
 * Le pilote d'une course, sans React : il tient l'état de course, fait tourner
 * la boucle d'affichage (`requestAnimationFrame`), programme les bips à
 * l'avance (`scheduleCues` du domaine) et garde l'écran allumé.
 *
 * Le temps vient toujours de l'horloge (`performance.now()`), jamais d'un
 * compteur : une image sautée ou un retour du fond ne décale rien.
 */

export interface RunView {
  run: RunState;
  snap: RunSnapshot;
  /** Résumé, une fois la course finie ou arrêtée ; null avant. */
  summary: RunSummary | null;
  /** L'audio est coupé depuis plus de `SOUND_OFF_GRACE_MS` : l'écran propose de le réactiver. */
  soundOff: boolean;
}

/**
 * Délai avant de signaler un son coupé : au retour du fond, iOS rend l'audio
 * en quelques dizaines de ms, inutile d'afficher un bandeau qui clignote.
 */
export const SOUND_OFF_GRACE_MS = 1_500;

const MUTED_STATES: ReadonlySet<string> = new Set(['suspended', 'interrupted', 'closed']);

export interface RunControllerEnv {
  sound?: Pick<
    SoundPlayer,
    'unlock' | 'now' | 'schedule' | 'cancelAll' | 'subscribe' | 'state' | 'setVolume'
  >;
  /** Volume des bips (0 à 1), lu à chaque départ ; par défaut, celui des réglages (lot 2). */
  volume?: () => number;
  wakeLock?: Pick<ScreenWakeLock, 'acquire' | 'release'>;
  now?: () => number;
  requestFrame?: (cb: () => void) => number;
  cancelFrame?: (id: number) => void;
  document?: Document;
}

export interface RunController {
  readonly phases: readonly Phase[];
  getView(): RunView;
  subscribe(listener: () => void): () => void;
  /**
   * Départ, dans le geste de Johan. `freshAudio` (par défaut) : un contexte
   * audio neuf ; `false` quand l'éditeur l'a déjà créé dans son propre geste.
   */
  start(options?: { freshAudio?: boolean }): void;
  pause(): void;
  resume(): void;
  next(): void;
  previous(): void;
  /** Arrêt (abandon), sans bip final. */
  stop(): void;
  tap(): void;
  /** Nouvelle course, lancée tout de suite : du même chrono, ou de `definition` (autre nombre de tours). */
  restart(definition?: TimerDefinition): void;
  /** Son coupé par iOS : contexte audio neuf, dans le geste, et bips reprogrammés. */
  reviveSound(): void;
  /** Branche la page (premier plan, audio) ; rend la sortie, qui coupe tout. */
  connect(): () => void;
}

const isOver = (status: RunState['status']) => status === 'finished' || status === 'stopped';

export function createRunController(definition: TimerDefinition, env: RunControllerEnv = {}): RunController {
  const player = env.sound ?? defaultSound;
  const lock = env.wakeLock ?? defaultWakeLock;
  const volume = env.volume ?? (() => loadSettings().beepVolume);
  const now = env.now ?? (() => performance.now());
  const requestFrame = env.requestFrame ?? ((cb) => requestAnimationFrame(cb));
  const cancelFrame = env.cancelFrame ?? ((id) => cancelAnimationFrame(id));
  const doc = env.document ?? globalThis.document;

  let phases = compile(definition);
  let run = createRun();
  let schedule: CueSchedule = createCueSchedule();
  let view: RunView = { run, snap: snapshot(phases, run, now()), summary: null, soundOff: false };
  /** Heure à laquelle l'audio s'est coupé ; null tant qu'il marche. */
  let mutedSince: number | null = null;
  let frameId: number | null = null;
  /** Hors de l'écran (pas encore branché, ou quitté) : plus aucune commande. */
  let disposed = true;
  const listeners = new Set<() => void>();

  const publish = (at: number) => {
    const snap = snapshot(phases, run, at);
    const soundOff = mutedSince !== null && at - mutedSince >= SOUND_OFF_GRACE_MS;
    view = { run, snap, summary: isOver(snap.status) ? summarize(phases, run, at) : null, soundOff };
    for (const listener of listeners) listener();
  };

  /** Une image : bips des prochaines 500 ms, fin naturelle, affichage. */
  const frame = (at: number) => {
    const step = scheduleCues(phases, schedule, run, at);
    schedule = step.schedule;
    if (step.cancelAll) player.cancelAll();
    const audioNow = player.now();
    for (const { cue, inMs } of step.cues) {
      const kind = soundForCue(cue);
      if (kind) player.schedule(kind, audioNow + Math.max(inMs, 0) / 1000);
    }
    if (run.status === 'running' && snapshot(phases, run, at).status === 'finished') {
      // Fin du déroulé : la course se fige à la fin (le bip final est déjà programmé)
      run = finishRun(phases, run, at);
    }
    if (isOver(run.status)) {
      stopLoop();
      void lock.release();
    }
    publish(at);
  };

  const loop = () => {
    frameId = null;
    if (disposed) return;
    frame(now());
    if (!isOver(run.status) && run.status !== 'ready') frameId = requestFrame(loop);
  };

  const startLoop = () => {
    if (frameId === null && !disposed) frameId = requestFrame(loop);
  };

  function stopLoop() {
    if (frameId !== null) cancelFrame(frameId);
    frameId = null;
  }

  /** Commande de Johan : annule les bips programmés et prend l'image tout de suite. */
  const command = (cmd: RunCommand) => {
    if (disposed) return;
    // Chaque geste redébloque l'audio : iOS ne l'ouvre que pendant un tap
    void player.unlock();
    const at = now();
    const before = run;
    run = cmd(phases, run, at);
    if (run === before) return;
    player.cancelAll();
    schedule = resetCueSchedule(phases, before, at);
    frame(at);
    if (!isOver(run.status)) startLoop();
  };

  /** Retour au premier plan, ou audio relancé : on repart de maintenant, sans bips en retard. */
  const resync = () => {
    if (disposed || (run.status !== 'running' && run.status !== 'paused')) return;
    const at = now();
    // Le temps passé au fond ne compte pas : iOS rend l'audio juste après le retour
    if (mutedSince !== null) mutedSince = at;
    player.cancelAll();
    schedule = resetCueSchedule(phases, run, at);
    frame(at);
    startLoop();
  };

  const onVisibilityChange = () => {
    if (doc.visibilityState === 'visible') resync();
    // Au fond, iOS suspend l'audio : un bip programmé sonnerait en retard au retour
    else player.cancelAll();
  };

  let audioState = player.state;
  const onSoundChange = () => {
    const previous = audioState;
    audioState = player.state;
    if (MUTED_STATES.has(audioState)) mutedSince ??= now();
    else mutedSince = null;
    if (audioState === 'running' && previous !== 'running') resync();
    else if (!disposed) publish(now());
  };

  const start = ({ freshAudio = true }: { freshAudio?: boolean } = {}) => {
    if (disposed) return;
    // Dans le geste : iOS n'accorde l'écran allumé et l'audio que pendant un tap
    void lock.acquire();
    player.setVolume(volume());
    // Contexte neuf à chaque départ : après un verrouillage de l'iPhone entre
    // deux chronos, l'ancien pouvait rester muet sans le dire (04/12/2026)
    if (freshAudio) void player.unlock({ fresh: true });
    command(startRun);
  };

  return {
    get phases() {
      return phases;
    },
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start,
    pause: () => command(pauseRun),
    resume: () => command(resumeRun),
    next: () => command(nextPhase),
    previous: () => command(previousPhase),
    stop: () => command(stopRun),
    reviveSound() {
      if (disposed) return;
      void player.unlock({ fresh: true });
      mutedSince = null;
      resync();
    },
    tap() {
      // Un tour ne change pas le déroulé : rien à reprogrammer, le bip en cours continue
      if (disposed) return;
      const at = now();
      run = tapLap(phases, run, at);
      publish(at);
    },
    restart(next) {
      if (disposed) return;
      player.cancelAll();
      stopLoop();
      if (next) phases = compile(next);
      run = createRun();
      schedule = createCueSchedule();
      publish(now());
      start();
    },
    connect() {
      disposed = false;
      doc.addEventListener('visibilitychange', onVisibilityChange);
      const unsubscribeSound = player.subscribe(onSoundChange);
      if (run.status === 'running' || run.status === 'paused') {
        // Écran rebranché en pleine course : il doit rester allumé
        void lock.acquire();
        resync();
      }
      return () => {
        // Sortie de l'écran : silence, boucle arrêtée, écran relâché
        disposed = true;
        stopLoop();
        player.cancelAll();
        void lock.release();
        doc.removeEventListener('visibilitychange', onVisibilityChange);
        unsubscribeSound();
      };
    },
  };
}
