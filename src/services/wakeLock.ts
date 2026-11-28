/**
 * Écran gardé allumé pendant une course (Screen Wake Lock).
 *
 * iOS relâche le verrou dès que l'app passe au fond ou que l'écran se
 * verrouille : tant que la course le veut (`acquire()` sans `release()`), il
 * est repris au retour au premier plan. Si l'API manque ou refuse, l'état le
 * dit à l'écran, sans exception.
 */

/**
 * - `off` : la course ne demande rien ;
 * - `active` : l'écran reste allumé ;
 * - `pending` : voulu, mais relâché par le système, repris au retour ;
 * - `unsupported` : pas d'API (navigateur trop ancien, page non sécurisée) ;
 * - `error` : le navigateur a refusé (message dans `error`).
 */
export type WakeLockStatus = 'off' | 'active' | 'pending' | 'unsupported' | 'error';

export interface WakeLockEnv {
  navigator?: Navigator;
  document?: Document;
}

export interface ScreenWakeLock {
  readonly status: WakeLockStatus;
  readonly error: string | null;
  acquire(): Promise<WakeLockStatus>;
  release(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

export function createWakeLock(env: WakeLockEnv = {}): ScreenWakeLock {
  const nav = () => env.navigator ?? globalThis.navigator;
  const doc = () => env.document ?? globalThis.document;

  let wanted = false;
  let sentinel: WakeLockSentinel | null = null;
  let requesting: Promise<void> | null = null;
  let status: WakeLockStatus = 'off';
  let error: string | null = null;
  let watching = false;
  const listeners = new Set<() => void>();

  const set = (next: WakeLockStatus, message: string | null = null) => {
    status = next;
    error = message;
    for (const listener of listeners) listener();
  };

  const onRelease = () => {
    sentinel = null;
    if (wanted) set('pending');
  };

  const request = (): Promise<void> => {
    if (requesting) return requesting;
    const api = nav()?.wakeLock;
    if (!api) {
      set('unsupported');
      return Promise.resolve();
    }
    if (doc().visibilityState !== 'visible') {
      // Une demande page cachée est toujours refusée : on attend le retour
      set('pending');
      return Promise.resolve();
    }
    requesting = api
      .request('screen')
      .then(
        (s) => {
          if (!wanted) {
            // release() appelé pendant la demande
            void s.release();
            return;
          }
          sentinel = s;
          s.addEventListener('release', onRelease, { once: true });
          set('active');
        },
        (e: unknown) => {
          if (wanted) set('error', e instanceof Error ? e.message || e.name : String(e));
        },
      )
      .finally(() => {
        requesting = null;
      });
    return requesting;
  };

  const onVisibilityChange = () => {
    if (wanted && !sentinel && doc().visibilityState === 'visible') void request();
  };

  return {
    get status() {
      return status;
    },
    get error() {
      return error;
    },

    async acquire() {
      wanted = true;
      if (!watching) {
        doc().addEventListener('visibilitychange', onVisibilityChange);
        watching = true;
      }
      if (!sentinel) await request();
      return status;
    },

    async release() {
      wanted = false;
      const s = sentinel;
      sentinel = null;
      if (s) {
        s.removeEventListener('release', onRelease);
        await s.release().catch(() => undefined);
      }
      if (status !== 'unsupported') set('off');
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Le verrou d'écran de l'app (un seul pour tous les écrans). */
export const wakeLock = createWakeLock();
