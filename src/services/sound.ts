/**
 * Bips du chrono, synthétisés en Web Audio : des oscillateurs, aucun fichier.
 *
 * Usage par l'écran de course :
 *  - `unlock()` dans chaque geste de Johan (« Démarrer », « Reprendre »...) :
 *    iOS n'ouvre l'audio que pendant un tap, et le refaire ne coûte rien ;
 *  - `unlock({ fresh: true })` au départ d'une course : un contexte neuf, créé
 *    dans le geste. Sur iPhone, après un verrouillage entre deux chronos,
 *    l'ancien contexte pouvait rester muet sans le dire (04/12/2026) ;
 *  - `schedule(kind, at)` programme un bip à l'avance sur l'horloge audio
 *    (`now()` + délai en secondes) : il tombe pile même si l'écran rame ;
 *  - `cancelAll()` à la pause et au saut de phase, puis on reprogramme ;
 *  - `subscribe()` : quand l'état repasse à « running » (retour du fond),
 *    l'horloge audio a pu s'arrêter pendant la suspension, on reprogramme.
 */

export const SOUND_KINDS = ['countdown', 'phaseStart', 'phaseRest', 'warning', 'finish'] as const;
export type SoundKind = (typeof SOUND_KINDS)[number];

/** `locked` : jamais débloqué ; `unavailable` : pas de Web Audio. Le reste vient de l'AudioContext. */
export type SoundState = 'locked' | 'unavailable' | 'running' | 'suspended' | 'interrupted' | 'closed';

/**
 * Types de l'Audio Session API (Safari 17+). « ambient » par défaut : testé par
 * Johan sur iPhone le 28/11/2026, les bips passent par-dessus sa musique et
 * sonnent même en mode silencieux. « playback » restait muet dès qu'une
 * musique jouait sur l'iPhone.
 */
export const AUDIO_SESSION_TYPES = ['ambient', 'auto', 'playback', 'transient', 'transient-solo'] as const;
export type AudioSessionType = (typeof AUDIO_SESSION_TYPES)[number];

interface AudioSessionLike {
  type: string;
}

export interface SoundEnv {
  /** Fabrique du contexte audio, `null` s'il n'existe pas. */
  createContext?: () => AudioContext | null;
  navigator?: Navigator;
  document?: Document;
}

export interface SoundPlayer {
  readonly state: SoundState;
  readonly volume: number;
  /** Type de session audio en cours, `null` si l'API n'existe pas. */
  readonly sessionType: string | null;
  /** `fresh` : remplace le contexte par un neuf (départ d'une course). */
  unlock(options?: { fresh?: boolean }): Promise<boolean>;
  now(): number;
  schedule(kind: SoundKind, atAudioTime: number): boolean;
  play(kind: SoundKind): boolean;
  cancelAll(): void;
  setVolume(volume: number): void;
  setSessionType(type: AudioSessionType): void;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

interface Tone {
  /** Hz */
  freq: number;
  /** Départ après l'heure du son, en secondes */
  at: number;
  /** Durée en secondes */
  dur: number;
  wave: OscillatorType;
}

/*
 * Signatures choisies pour se distinguer dans une salle bruyante, sur le petit
 * haut-parleur de l'iPhone (entre 600 et 2 100 Hz, il rend mal les graves) :
 *  - countdown : bip court et sec, le même pour 3, 2 et 1 ;
 *  - phaseStart : bip long et aigu, le « go » ;
 *  - phaseRest : deux notes qui descendent, plus douces (sinus) ;
 *  - warning : trois bips très rapides, comme le claquoir de fin de round ;
 *  - finish : arpège montant terminé par une note longue.
 */
const TONES: Record<SoundKind, readonly Tone[]> = {
  countdown: [{ freq: 880, at: 0, dur: 0.15, wave: 'square' }],
  phaseStart: [{ freq: 1320, at: 0, dur: 0.7, wave: 'square' }],
  phaseRest: [
    { freq: 988, at: 0, dur: 0.25, wave: 'sine' },
    { freq: 659, at: 0.3, dur: 0.45, wave: 'sine' },
  ],
  warning: [
    { freq: 1760, at: 0, dur: 0.08, wave: 'square' },
    { freq: 1760, at: 0.13, dur: 0.08, wave: 'square' },
    { freq: 1760, at: 0.26, dur: 0.08, wave: 'square' },
  ],
  finish: [
    { freq: 1047, at: 0, dur: 0.18, wave: 'square' },
    { freq: 1319, at: 0.22, dur: 0.18, wave: 'square' },
    { freq: 1568, at: 0.44, dur: 0.18, wave: 'square' },
    { freq: 2093, at: 0.66, dur: 1, wave: 'square' },
  ],
};

/** Montée et descente du volume de chaque note : sans elles, un « clic » à chaque bip. */
const ATTACK = 0.005;
const RELEASE = 0.02;
/** Chaque note à mi-puissance : marge avant saturation, le volume général fait le reste. */
const TONE_PEAK = 0.5;

interface Voice {
  osc: OscillatorNode;
  gain: GainNode;
}

function defaultCreateContext(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  return new AudioContext({ latencyHint: 'interactive' });
}

function isPlayable(c: AudioContext | null): c is AudioContext {
  return c !== null && c.state !== 'closed';
}

function clampVolume(volume: number) {
  if (!Number.isFinite(volume)) return 0;
  return Math.min(1, Math.max(0, volume));
}

export function createSoundPlayer(env: SoundEnv = {}): SoundPlayer {
  const createContext = env.createContext ?? defaultCreateContext;
  const nav = () => env.navigator ?? globalThis.navigator;
  const doc = () => env.document ?? globalThis.document;

  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let unavailable = false;
  let watchingVisibility = false;
  let volume = 1;
  let sessionType: AudioSessionType = 'ambient';
  const voices = new Set<Voice>();
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const audioSession = () => (nav() as Navigator & { audioSession?: AudioSessionLike }).audioSession ?? null;

  const applySessionType = () => {
    const session = audioSession();
    // Réécrire la même valeur à chaque tap ne sert à rien : on ne touche qu'en cas de changement
    if (session && session.type !== sessionType) session.type = sessionType;
  };

  const resume = () => {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    // Refus possible hors geste ou pendant un appel : l'état reste lisible, on réessaiera
    ctx.resume().catch(() => undefined);
  };

  const onVisibilityChange = () => {
    if (doc().visibilityState === 'visible') resume();
  };

  /** Coupe et ferme le contexte en cours ; le prochain déblocage en crée un neuf. */
  const closeContext = () => {
    player.cancelAll();
    if (!ctx) return;
    ctx.removeEventListener('statechange', notify);
    ctx.close().catch(() => undefined);
    ctx = null;
    master = null;
  };

  const player: SoundPlayer = {
    get state() {
      if (unavailable) return 'unavailable';
      if (!ctx) return 'locked';
      return ctx.state as SoundState;
    },
    get volume() {
      return volume;
    },
    get sessionType() {
      return audioSession()?.type ?? null;
    },

    unlock({ fresh = false } = {}) {
      // Tout se fait ici avant le premier await : iOS exige que ce soit dans le geste.
      applySessionType();
      if (fresh) closeContext();
      if (!ctx && !unavailable) {
        ctx = createContext();
        if (!ctx) {
          unavailable = true;
          notify();
          return Promise.resolve(false);
        }
        master = ctx.createGain();
        master.gain.setValueAtTime(volume, ctx.currentTime);
        master.connect(ctx.destination);
        ctx.addEventListener('statechange', notify);
        if (!watchingVisibility) {
          doc().addEventListener('visibilitychange', onVisibilityChange);
          watchingVisibility = true;
        }
        notify();
      }
      const c = ctx;
      if (!isPlayable(c)) return Promise.resolve(false);

      // Un son muet joué dans le geste : c'est lui qui ouvre la sortie audio sur iOS.
      const silent = c.createBufferSource();
      silent.buffer = c.createBuffer(1, 1, 22050);
      silent.connect(c.destination);
      silent.start(0);

      if (c.state === 'running') return Promise.resolve(true);
      return c.resume().then(
        () => c.state === 'running',
        () => false,
      );
    },

    now() {
      return ctx?.currentTime ?? 0;
    },

    schedule(kind, atAudioTime) {
      const c = ctx;
      if (!isPlayable(c) || !master) return false;
      const base = Math.max(atAudioTime, c.currentTime);
      for (const tone of TONES[kind]) {
        const start = base + tone.at;
        const end = start + tone.dur;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = tone.wave;
        osc.frequency.setValueAtTime(tone.freq, start);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(TONE_PEAK, start + ATTACK);
        gain.gain.setValueAtTime(TONE_PEAK, end - RELEASE);
        gain.gain.linearRampToValueAtTime(0, end);
        osc.connect(gain);
        gain.connect(master);
        const voice: Voice = { osc, gain };
        voices.add(voice);
        osc.addEventListener(
          'ended',
          () => {
            voices.delete(voice);
            gain.disconnect();
          },
          { once: true },
        );
        osc.start(start);
        osc.stop(end);
      }
      return true;
    },

    play(kind) {
      return player.schedule(kind, player.now());
    },

    cancelAll() {
      for (const { osc, gain } of voices) {
        try {
          osc.stop();
        } catch {
          // Déjà arrêté : rien à faire, la déconnexion suffit à le faire taire
        }
        osc.disconnect();
        gain.disconnect();
      }
      voices.clear();
    },

    setVolume(next) {
      volume = clampVolume(next);
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(volume, ctx.currentTime);
      }
      notify();
    },

    setSessionType(type) {
      sessionType = type;
      applySessionType();
      notify();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    dispose() {
      closeContext();
      doc().removeEventListener('visibilitychange', onVisibilityChange);
      watchingVisibility = false;
      listeners.clear();
    },
  };

  return player;
}

/** Le lecteur de l'app : un seul contexte audio, débloqué une fois pour tous les écrans. */
export const sound = createSoundPlayer();
