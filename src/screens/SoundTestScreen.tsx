import { useEffect, useSyncExternalStore } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  AUDIO_SESSION_TYPES,
  sound,
  type AudioSessionType,
  type SoundKind,
  type SoundState,
} from '../services/sound';
import { wakeLock, type WakeLockStatus } from '../services/wakeLock';

/*
 * PAGE PROVISOIRE (lot 3a) : banc d'essai des sons et de l'écran allumé, pour
 * que Johan valide sur son iPhone (mode silencieux, PWA installée). Elle sera
 * retirée quand l'écran de course (lot 3b) branchera les sons pour de vrai.
 */

const SOUND_BUTTONS: { kind: SoundKind; label: string }[] = [
  { kind: 'countdown', label: 'Compte à rebours (3, 2, 1)' },
  { kind: 'phaseStart', label: 'Début de travail' },
  { kind: 'phaseRest', label: 'Début de repos' },
  { kind: 'warning', label: 'Alerte de fin de round' },
  { kind: 'finish', label: 'Fin du chrono' },
];

const SOUND_STATE_LABELS: Record<SoundState, string> = {
  locked: 'Bloqué (touche un bouton)',
  unavailable: 'Web Audio absent',
  running: 'Prêt',
  suspended: 'En pause (suspendu)',
  interrupted: 'Interrompu par iOS',
  closed: 'Fermé',
};

const WAKE_LOCK_LABELS: Record<WakeLockStatus, string> = {
  off: 'Relâché',
  active: 'Actif, l’écran reste allumé',
  pending: 'En attente du retour au premier plan',
  unsupported: 'Non pris en charge ici',
  error: 'Refusé',
};

const SESSION_LABELS: Record<AudioSessionType, string> = {
  ambient: 'ambient (par défaut, validé sur iPhone)',
  auto: 'auto (choix de Safari)',
  playback: 'playback (muet avec de la musique)',
  transient: 'transient (notification)',
  'transient-solo': 'transient-solo (coupe le reste)',
};

function useSound() {
  return {
    state: useSyncExternalStore(sound.subscribe, () => sound.state),
    volume: useSyncExternalStore(sound.subscribe, () => sound.volume),
    sessionType: useSyncExternalStore(sound.subscribe, () => sound.sessionType),
  };
}

function useWakeLock() {
  return {
    status: useSyncExternalStore(wakeLock.subscribe, () => wakeLock.status),
    error: useSyncExternalStore(wakeLock.subscribe, () => wakeLock.error),
  };
}

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Chaque geste redébloque l'audio : iOS ne l'ouvre que pendant un tap. */
function playNow(kind: SoundKind) {
  void sound.unlock();
  sound.play(kind);
}

/** Le vrai déroulé d'un départ : 3, 2, 1 à une seconde d'écart, puis le « go ». */
function playCountdownThenStart() {
  void sound.unlock();
  sound.cancelAll();
  const t = sound.now() + 0.3;
  sound.schedule('countdown', t);
  sound.schedule('countdown', t + 1);
  sound.schedule('countdown', t + 2);
  sound.schedule('phaseStart', t + 3);
}

/** Pour tester l'écran verrouillé ou l'app au fond. */
function playIn10Seconds() {
  void sound.unlock();
  sound.schedule('finish', sound.now() + 10);
}

function isSessionType(value: string | null): value is AudioSessionType {
  return (AUDIO_SESSION_TYPES as readonly string[]).includes(value ?? '');
}

/**
 * Changer de type en cours de route ne suffit pas toujours à iOS : la page se
 * recharge avec le type dans l'adresse (`#/sons?session=ambient`), qui
 * s'applique avant le premier son. Marche aussi dans l'app installée, qui n'a
 * pas de bouton « recharger ».
 */
function reloadWithSessionType(type: AudioSessionType) {
  const url = new URL(window.location.href);
  url.hash = `#/sons?session=${type}`;
  window.history.replaceState(null, '', url);
  window.location.reload();
}

const buttonClass =
  'min-h-touch w-full rounded-lg border border-ink bg-paper-raised px-4 text-left font-medium active:bg-line';

export function SoundTestScreen() {
  const audio = useSound();
  const lock = useWakeLock();
  const lockWanted = lock.status === 'active' || lock.status === 'pending';
  const requestedSession = useSearchParams()[0].get('session');

  useEffect(() => {
    if (isSessionType(requestedSession)) sound.setSessionType(requestedSession);
  }, [requestedSession]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 pt-safe pb-safe">
      <header className="pt-4">
        <h1 className="text-3xl">Test des sons</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Page provisoire, retirée avec l’écran de course.{' '}
          <Link to="/" className="underline">
            Accueil
          </Link>
        </p>
      </header>

      <section aria-labelledby="etat">
        <h2 id="etat" className="mb-2 text-xl">
          État
        </h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-ink-muted">Audio</dt>
          <dd>{SOUND_STATE_LABELS[audio.state]}</dd>
          <dt className="text-ink-muted">Session audio</dt>
          <dd>{audio.sessionType ?? 'API absente'}</dd>
          <dt className="text-ink-muted">Écran allumé</dt>
          <dd>
            {WAKE_LOCK_LABELS[lock.status]}
            {lock.error ? ` (${lock.error})` : ''}
          </dd>
          <dt className="text-ink-muted">Ouverture</dt>
          <dd>{isStandalone() ? 'App installée' : 'Navigateur'}</dd>
          <dt className="text-ink-muted">Page sécurisée</dt>
          <dd>{window.isSecureContext ? 'Oui' : 'Non, écran allumé impossible'}</dd>
        </dl>
      </section>

      <section aria-labelledby="sons" className="flex flex-col gap-2">
        <h2 id="sons" className="text-xl">
          Sons
        </h2>
        {SOUND_BUTTONS.map(({ kind, label }) => (
          <button key={kind} type="button" className={buttonClass} onClick={() => playNow(kind)}>
            {label}
          </button>
        ))}
        <button type="button" className={buttonClass} onClick={playCountdownThenStart}>
          3, 2, 1 puis début
        </button>
        <button type="button" className={buttonClass} onClick={playIn10Seconds}>
          Fin du chrono dans 10 secondes
        </button>
        <button type="button" className={buttonClass} onClick={() => sound.cancelAll()}>
          Annuler les bips programmés
        </button>
      </section>

      <section aria-labelledby="reglages" className="flex flex-col gap-3">
        <h2 id="reglages" className="text-xl">
          Réglages
        </h2>
        <label className="flex flex-col gap-1">
          <span>
            Volume {Math.round(audio.volume * 100)}
            {' '}%
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(audio.volume * 100)}
            onChange={(e) => sound.setVolume(Number(e.target.value) / 100)}
            className="min-h-touch"
          />
        </label>
        {audio.sessionType !== null && (
          <label className="flex flex-col gap-1">
            <span>Type de session audio</span>
            <select
              value={audio.sessionType}
              onChange={(e) => {
                if (isSessionType(e.target.value)) reloadWithSessionType(e.target.value);
              }}
              className="min-h-touch rounded-lg border border-ink bg-paper-raised px-3"
            >
              {AUDIO_SESSION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {SESSION_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className={buttonClass}
          onClick={() => void (lockWanted ? wakeLock.release() : wakeLock.acquire())}
        >
          {lockWanted ? 'Laisser l’écran s’éteindre' : 'Garder l’écran allumé'}
        </button>
      </section>
    </main>
  );
}
