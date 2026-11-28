/**
 * La bibliothèque des chronos (lot 2) : lecture tolérante du stockage local et
 * opérations sur la liste (enregistrer, supprimer, dupliquer, fusionner un
 * import, remettre les modèles). Fonctions pures : les identifiants neufs
 * entrent en paramètre.
 *
 * Ce que ces tests protègent :
 *  - un stockage absent se distingue d'un stockage vide (première ouverture :
 *    c'est là qu'on installe les modèles) ;
 *  - un stockage abîmé ne perd jamais les chronos lisibles : ils sont gardés,
 *    le reste est rendu à part (mis de côté par le service, signalé à l'écran) ;
 *  - un stockage illisible en entier (pas du JSON, version inconnue) est
 *    signalé, jamais pris pour une première ouverture ;
 *  - la copie se place sous l'original, avec « (copie) » dans un nom de
 *    60 caractères au plus ;
 *  - la fusion remplace un chrono de même identifiant et ajoute les autres ;
 *  - « Remettre les modèles » recrée les modèles supprimés sans toucher aux
 *    modèles modifiés ni aux autres chronos.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_TIMERS,
  createDefinition,
  duplicateTimer,
  mergeTimers,
  readLibrary,
  removeTimer,
  restoreBuiltIns,
  serializeTimerFile,
  timerDefinitionSchema,
  upsertTimer,
  type TimerDefinition,
} from '..';

const boxe = { ...createDefinition('boxing', 'a'), name: 'Boxe du lundi' };
const amrap = { ...createDefinition('amrap', 'b'), name: 'AMRAP 20’' };
const emom = { ...createDefinition('emom', 'c'), name: 'EMOM 12’' };

describe('readLibrary', () => {
  it('rien d’enregistré : « missing » (première ouverture)', () => {
    expect(readLibrary(null)).toEqual({ status: 'missing' });
  });

  it('un fichier valide : ses chronos, dans l’ordre', () => {
    expect(readLibrary(serializeTimerFile([boxe, amrap]))).toEqual({ status: 'ok', timers: [boxe, amrap] });
  });

  it('une liste vide reste une liste vide (pas une première ouverture)', () => {
    expect(readLibrary(serializeTimerFile([]))).toEqual({ status: 'ok', timers: [] });
  });

  it('un chrono abîmé : les autres sont gardés, l’abîmé est rendu à part', () => {
    const broken = { ...amrap, durationSeconds: -5 };
    const raw = JSON.stringify({ version: 1, timers: [boxe, broken, emom] });

    expect(readLibrary(raw)).toEqual({ status: 'partial', timers: [boxe, emom], rejected: [broken] });
  });

  it('deux chronos de même identifiant : le premier est gardé, le second rendu à part', () => {
    const twin = { ...emom, id: 'a' };
    const raw = JSON.stringify({ version: 1, timers: [boxe, twin] });

    expect(readLibrary(raw)).toEqual({ status: 'partial', timers: [boxe], rejected: [twin] });
  });

  it('pas du JSON : « unreadable », avec un message', () => {
    const result = readLibrary('{ pas du json');

    expect(result.status).toBe('unreadable');
    expect(result).toHaveProperty('error', expect.any(String));
  });

  it('version inconnue : « unreadable », rien n’est lu', () => {
    const result = readLibrary(JSON.stringify({ version: 2, timers: [boxe] }));

    expect(result).toEqual({ status: 'unreadable', error: 'Version de fichier inconnue.' });
  });

  it('JSON sans liste de chronos : « unreadable »', () => {
    expect(readLibrary(JSON.stringify({ version: 1 })).status).toBe('unreadable');
    expect(readLibrary('null').status).toBe('unreadable');
    expect(readLibrary('[]').status).toBe('unreadable');
  });
});

describe('upsertTimer', () => {
  it('un chrono nouveau va en bas de la liste', () => {
    expect(upsertTimer([boxe, amrap], emom)).toEqual([boxe, amrap, emom]);
  });

  it('un chrono existant est remplacé à sa place', () => {
    const renamed = { ...amrap, name: 'AMRAP 15’', durationSeconds: 900 };

    expect(upsertTimer([boxe, amrap, emom], renamed)).toEqual([boxe, renamed, emom]);
  });

  it('ne modifie pas la liste reçue', () => {
    const list = [boxe];
    upsertTimer(list, amrap);

    expect(list).toEqual([boxe]);
  });
});

describe('removeTimer', () => {
  it('retire le chrono de cet identifiant', () => {
    expect(removeTimer([boxe, amrap, emom], 'b')).toEqual([boxe, emom]);
  });

  it('identifiant inconnu : liste inchangée', () => {
    expect(removeTimer([boxe, amrap], 'zzz')).toEqual([boxe, amrap]);
  });
});

describe('duplicateTimer', () => {
  it('la copie se place juste sous l’original, nom suivi de « (copie) », identifiant neuf', () => {
    const result = duplicateTimer([boxe, amrap, emom], 'b', 'n1');

    expect(result).toEqual([boxe, amrap, { ...amrap, id: 'n1', name: 'AMRAP 20’ (copie)' }, emom]);
  });

  it('un nom long est raccourci pour tenir en 60 caractères, et la copie reste valide', () => {
    const long = { ...boxe, name: 'B'.repeat(60) };
    const copy = duplicateTimer([long], 'a', 'n1')[1]!;

    expect(copy.name).toBe(`${'B'.repeat(52)} (copie)`);
    expect(copy.name).toHaveLength(60);
    expect(timerDefinitionSchema.safeParse(copy).success).toBe(true);
  });

  it('identifiant inconnu : liste inchangée', () => {
    expect(duplicateTimer([boxe], 'zzz', 'n1')).toEqual([boxe]);
  });
});

describe('mergeTimers', () => {
  it('un chrono importé de même identifiant remplace l’existant à sa place', () => {
    const imported = { ...amrap, name: 'AMRAP importé' };

    expect(mergeTimers([boxe, amrap, emom], [imported])).toEqual([boxe, imported, emom]);
  });

  it('les chronos importés nouveaux s’ajoutent en bas, dans l’ordre du fichier', () => {
    expect(mergeTimers([boxe], [emom, amrap])).toEqual([boxe, emom, amrap]);
  });

  it('fichier vide : liste inchangée', () => {
    expect(mergeTimers([boxe, amrap], [])).toEqual([boxe, amrap]);
  });
});

describe('restoreBuiltIns', () => {
  it('liste vide : les 7 modèles, dans leur ordre', () => {
    expect(restoreBuiltIns([])).toEqual(BUILT_IN_TIMERS);
  });

  it('recrée en bas les modèles supprimés, sans toucher aux autres chronos', () => {
    const [tabata, , ...rest] = BUILT_IN_TIMERS;
    const list: TimerDefinition[] = [boxe, tabata!];

    expect(restoreBuiltIns(list)).toEqual([boxe, tabata, BUILT_IN_TIMERS[1], ...rest]);
  });

  it('un modèle modifié garde tes modifications', () => {
    const modified = { ...BUILT_IN_TIMERS[0]!, name: 'Tabata maison' } as TimerDefinition;
    const result = restoreBuiltIns([modified]);

    expect(result[0]).toEqual(modified);
    expect(result).toHaveLength(7);
  });

  it('tous les modèles déjà là : liste inchangée', () => {
    expect(restoreBuiltIns([...BUILT_IN_TIMERS])).toEqual(BUILT_IN_TIMERS);
  });
});
