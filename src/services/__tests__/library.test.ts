/**
 * Le service de bibliothèque : les chronos de Johan dans le stockage local.
 *
 * Ce que ces tests protègent :
 *  - première ouverture : les 7 modèles sont installés et enregistrés ;
 *  - une donnée illisible ne fait pas planter l'app et ne s'efface jamais en
 *    silence : le texte d'origine est mis de côté, et signalé ;
 *  - si la mise de côté échoue, l'original reste en place, intact ;
 *  - chaque écriture est relue telle quelle à l'ouverture suivante ;
 *  - un stockage qui refuse l'écriture ne change rien et le dit.
 *
 * Stockage : le localStorage de jsdom (vidé avant chaque test), ou un double
 * qui refuse d'écrire. Import du vrai module.
 */
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TIMERS, createDefinition, serializeTimerFile } from '../../domain';
import { createLibraryStore, type LibraryDeps } from '../library';
import { STORAGE_KEYS, type KeyValueStorage } from '../storage';

const NOW = new Date('2026-11-28T10:00:00.000Z');
let ids = 0;
const deps = (storage: KeyValueStorage | null = localStorage): LibraryDeps => ({
  storage,
  newId: () => `id-${++ids}`,
  now: () => NOW,
});
const open = (storage?: KeyValueStorage | null) => createLibraryStore(deps(storage));

function refusingWrites(seed: Record<string, string>): KeyValueStorage {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: () => {
      throw new DOMException('plein', 'QuotaExceededError');
    },
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

const boxe = { ...createDefinition('boxing', 'a'), name: 'Boxe du lundi' };

describe('createLibraryStore', () => {
  it('première ouverture : les 7 modèles, enregistrés', () => {
    const store = open();

    expect(store.getSnapshot()).toEqual({ timers: BUILT_IN_TIMERS, quarantine: [], error: null });
    expect(localStorage.getItem(STORAGE_KEYS.timers)).toBe(serializeTimerFile(BUILT_IN_TIMERS));
  });

  it('une liste vidée par Johan reste vide à la réouverture', () => {
    localStorage.setItem(STORAGE_KEYS.timers, serializeTimerFile([]));

    expect(open().getSnapshot().timers).toEqual([]);
  });

  it('enregistrer, dupliquer, supprimer : relu à l’ouverture suivante', () => {
    const store = open();
    store.remove('builtin-tabata');
    store.save(boxe);
    store.duplicate('a');

    const reopened = open().getSnapshot().timers;
    expect(reopened.map((t) => t.id)).not.toContain('builtin-tabata');
    expect(reopened.slice(-2).map((t) => t.name)).toEqual(['Boxe du lundi', 'Boxe du lundi (copie)']);
  });

  it('chrono abîmé : les lisibles gardés, l’original mis de côté et signalé', () => {
    const raw = JSON.stringify({ version: 1, timers: [boxe, { id: 'x', type: 'boxing' }] });
    localStorage.setItem(STORAGE_KEYS.timers, raw);

    const state = open().getSnapshot();

    expect(state.timers).toEqual([boxe]);
    expect(state.quarantine).toEqual([
      {
        key: `${STORAGE_KEYS.quarantinePrefix}2026-11-28T10:00:00.000Z`,
        savedAt: '2026-11-28T10:00:00.000Z',
        reason: '1 chrono illisible',
        raw,
      },
    ]);
    expect(open().getSnapshot().timers).toEqual([boxe]);
  });

  it('tout illisible : liste vide, original mis de côté, pas de modèles réinstallés', () => {
    localStorage.setItem(STORAGE_KEYS.timers, '{ abîmé');

    const state = open().getSnapshot();

    expect(state.timers).toEqual([]);
    expect(state.quarantine).toHaveLength(1);
    expect(state.quarantine[0]!.raw).toBe('{ abîmé');
  });

  it('deux mises de côté à la même heure ne s’écrasent pas', () => {
    localStorage.setItem(STORAGE_KEYS.timers, 'un');
    open();
    localStorage.setItem(STORAGE_KEYS.timers, 'deux');

    expect(
      open()
        .getSnapshot()
        .quarantine.map((q) => q.raw),
    ).toEqual(['un', 'deux']);
  });

  it('mise de côté impossible : l’original reste en place et le problème est signalé', () => {
    const storage = refusingWrites({ [STORAGE_KEYS.timers]: '{ abîmé' });

    const state = open(storage).getSnapshot();

    expect(storage.getItem(STORAGE_KEYS.timers)).toBe('{ abîmé');
    expect(state.error).toMatch(/restent en place/);
  });

  it('écriture refusée : rien ne change et l’erreur est signalée', () => {
    const storage = refusingWrites({ [STORAGE_KEYS.timers]: serializeTimerFile([boxe]) });
    const store = open(storage);

    expect(store.remove('a')).toBe(false);
    expect(store.getSnapshot().timers).toEqual([boxe]);
    expect(store.getSnapshot().error).toMatch(/Enregistrement impossible/);
  });

  it('stockage indisponible : les modèles en mémoire, et un avertissement', () => {
    const state = open(null).getSnapshot();

    expect(state.timers).toEqual(BUILT_IN_TIMERS);
    expect(state.error).toMatch(/Stockage indisponible/);
  });

  it('importer : fusionner garde les chronos, remplacer les retire', () => {
    const store = open();
    store.importTimers([boxe], 'merge');
    expect(store.getSnapshot().timers).toHaveLength(8);

    store.importTimers([boxe], 'replace');
    expect(open().getSnapshot().timers).toEqual([boxe]);
  });

  it('remettre les modèles : rend le nombre de modèles recréés', () => {
    const store = open();
    store.remove('builtin-tabata');
    store.remove('builtin-emom-10');

    expect(store.restoreBuiltIns()).toBe(2);
    expect(store.restoreBuiltIns()).toBe(0);
  });

  it('effacer une donnée mise de côté (sur demande de Johan)', () => {
    localStorage.setItem(STORAGE_KEYS.timers, '{ abîmé');
    const store = open();
    const [entry] = store.getSnapshot().quarantine;

    store.deleteQuarantine(entry!.key);

    expect(store.getSnapshot().quarantine).toEqual([]);
    expect(localStorage.getItem(entry!.key)).toBeNull();
  });

  it('prévient les abonnés à chaque écriture', () => {
    const store = open();
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.save(boxe);
    unsubscribe();
    store.remove('a');

    expect(calls).toBe(1);
  });
});
