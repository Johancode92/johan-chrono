/**
 * L'écran gardé allumé pendant une course (Screen Wake Lock). iOS relâche le
 * verrou dès que l'app passe au fond : il faut le reprendre au retour.
 *
 * Ce que ces tests protègent :
 *  - acquire() demande un verrou « screen » et l'état passe à « active » ;
 *  - au retour au premier plan, un verrou relâché par le système est repris,
 *    tant que la course le veut ;
 *  - release() relâche et plus rien n'est repris ensuite ;
 *  - API absente ou refus du navigateur : un état lisible (« unsupported »,
 *    « error » avec le message), jamais d'exception.
 *
 * Import du vrai module ; seul le navigateur (navigator.wakeLock) est simulé.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWakeLock } from '../wakeLock';
import { setVisibility } from './fakeAudio';

class FakeSentinel extends EventTarget {
  released = false;
  readonly type = 'screen';
  release = vi.fn<() => Promise<void>>(async () => {
    this.systemRelease();
  });
  /** iOS relâche le verrou tout seul quand l'app passe au fond. */
  systemRelease() {
    if (this.released) return;
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

function setup(request?: (type: string) => Promise<FakeSentinel>) {
  const sentinels: FakeSentinel[] = [];
  const requestFn = vi.fn<(type: string) => Promise<FakeSentinel>>(
    request ??
      (async () => {
        const s = new FakeSentinel();
        sentinels.push(s);
        return s;
      }),
  );
  const nav = { wakeLock: { request: requestFn } } as unknown as Navigator;
  return { lock: createWakeLock({ navigator: nav }), request: requestFn, sentinels };
}

beforeEach(() => {
  setVisibility('visible');
});

describe('garder l’écran allumé', () => {
  it('au départ, rien n’est demandé', () => {
    const { lock, request } = setup();

    expect(lock.status).toBe('off');
    expect(request).not.toHaveBeenCalled();
  });

  it('acquire() demande un verrou d’écran et passe « active »', async () => {
    const { lock, request } = setup();

    await expect(lock.acquire()).resolves.toBe('active');

    expect(request).toHaveBeenCalledWith('screen');
    expect(lock.status).toBe('active');
  });

  it('deux acquire() de suite ne demandent qu’un verrou', async () => {
    const { lock, request } = setup();

    await lock.acquire();
    await lock.acquire();

    expect(request).toHaveBeenCalledTimes(1);
  });

  it('release() relâche le verrou', async () => {
    const { lock, sentinels } = setup();
    await lock.acquire();

    await lock.release();

    expect(sentinels[0]?.release).toHaveBeenCalled();
    expect(lock.status).toBe('off');
  });
});

describe('retour au premier plan', () => {
  it('un verrou relâché par le système passe « pending » puis est repris', async () => {
    const { lock, request, sentinels } = setup();
    await lock.acquire();

    setVisibility('hidden');
    sentinels[0]?.systemRelease();
    expect(lock.status).toBe('pending');

    setVisibility('visible');

    await vi.waitFor(() => expect(lock.status).toBe('active'));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('après release(), le retour au premier plan ne reprend rien', async () => {
    const { lock, request } = setup();
    await lock.acquire();
    await lock.release();

    setVisibility('hidden');
    setVisibility('visible');

    expect(request).toHaveBeenCalledTimes(1);
    expect(lock.status).toBe('off');
  });

  it('acquire() demandé page cachée attend le retour au premier plan', async () => {
    const { lock, request } = setup();
    setVisibility('hidden');

    await expect(lock.acquire()).resolves.toBe('pending');
    expect(request).not.toHaveBeenCalled();

    setVisibility('visible');
    await vi.waitFor(() => expect(lock.status).toBe('active'));
  });
});

describe('API absente ou refusée', () => {
  it('sans navigator.wakeLock : « unsupported », sans planter', async () => {
    const lock = createWakeLock({ navigator: {} as Navigator });

    await expect(lock.acquire()).resolves.toBe('unsupported');
    expect(lock.status).toBe('unsupported');
    await expect(lock.release()).resolves.toBeUndefined();
  });

  it('refus du navigateur : « error » avec le message, sans planter', async () => {
    const { lock } = setup(async () => {
      throw new DOMException('Refusé', 'NotAllowedError');
    });

    await expect(lock.acquire()).resolves.toBe('error');
    expect(lock.status).toBe('error');
    expect(lock.error).toContain('Refusé');
  });

  it('après un refus, le retour au premier plan retente', async () => {
    let calls = 0;
    const { lock } = setup(async () => {
      calls += 1;
      if (calls === 1) throw new DOMException('Refusé', 'NotAllowedError');
      return new FakeSentinel();
    });
    await lock.acquire();

    setVisibility('hidden');
    setVisibility('visible');

    await vi.waitFor(() => expect(lock.status).toBe('active'));
    expect(lock.error).toBeNull();
  });

  it('prévient les abonnés à chaque changement d’état', async () => {
    const { lock } = setup();
    const listener = vi.fn<() => void>();
    const unsubscribe = lock.subscribe(listener);

    await lock.acquire();
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    listener.mockClear();
    await lock.release();
    expect(listener).not.toHaveBeenCalled();
  });
});
