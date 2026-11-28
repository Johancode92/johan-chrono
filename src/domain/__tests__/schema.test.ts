/**
 * Les schémas zod des chronos : la lecture du stockage local et des fichiers
 * d'import (lot 2), au format versionné `{ version: 1, timers: [...] }`.
 *
 * Ce que ces tests protègent :
 *  - un fichier écrit par `serializeTimerFile` se relit à l'identique ;
 *  - un JSON cassé, une version inconnue ou un seul chrono invalide : tout le fichier est refusé,
 *    avec un message d'erreur ;
 *  - les réglages hors bornes sont refusés : durée négative ou décimale, travail à 0,
 *    zéro tour, nom vide, type inconnu ;
 *  - le For Time sans plafond (`capSeconds: null`) est valide.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_TIMERS,
  TIMER_FILE_VERSION,
  parseTimerFile,
  serializeTimerFile,
  timerDefinitionSchema,
  type TimerDefinition,
} from '..';

const valid: TimerDefinition = {
  id: 't1',
  name: 'Mon chrono',
  type: 'interval',
  prepSeconds: 10,
  endWarningSeconds: 0,
  workSeconds: 40,
  restSeconds: 20,
  rounds: 10,
  sets: 1,
  setRestSeconds: 0,
  cooldownSeconds: 0,
};

describe('parseTimerFile', () => {
  it('relit à l’identique un fichier écrit par serializeTimerFile', () => {
    const text = serializeTimerFile([...BUILT_IN_TIMERS, valid]);
    expect(parseTimerFile(text)).toEqual({ ok: true, timers: [...BUILT_IN_TIMERS, valid] });
  });

  it('le fichier porte la version 1', () => {
    expect(TIMER_FILE_VERSION).toBe(1);
    expect(JSON.parse(serializeTimerFile([valid]))).toEqual({ version: 1, timers: [valid] });
  });

  it('une liste vide est valide', () => {
    expect(parseTimerFile('{"version":1,"timers":[]}')).toEqual({ ok: true, timers: [] });
  });

  it.each([
    ['JSON cassé', '{"version":1,"timers":['],
    ['texte vide', ''],
    ['version inconnue', JSON.stringify({ version: 2, timers: [valid] })],
    ['version absente', JSON.stringify({ timers: [valid] })],
    ['pas un objet', JSON.stringify([valid])],
    ['un seul chrono invalide', JSON.stringify({ version: 1, timers: [valid, { ...valid, rounds: 0 }] })],
  ])('refuse tout le fichier : %s', (_, text) => {
    expect(parseTimerFile(text)).toEqual({ ok: false, error: expect.stringMatching(/\S/) });
  });
});

describe('timerDefinitionSchema', () => {
  it('accepte un For Time sans plafond', () => {
    const ft = {
      id: 'f',
      name: 'FT',
      type: 'forTime',
      prepSeconds: 10,
      endWarningSeconds: 0,
      capSeconds: null,
    };
    expect(timerDefinitionSchema.safeParse(ft).success).toBe(true);
  });

  it.each([
    ['durée négative', { ...valid, restSeconds: -1 }],
    ['durée décimale', { ...valid, workSeconds: 12.5 }],
    ['travail à 0', { ...valid, workSeconds: 0 }],
    ['zéro tour', { ...valid, rounds: 0 }],
    ['zéro série', { ...valid, sets: 0 }],
    ['préparation négative', { ...valid, prepSeconds: -10 }],
    ['alerte négative', { ...valid, endWarningSeconds: -1 }],
    ['nom vide', { ...valid, name: '   ' }],
    ['identifiant vide', { ...valid, id: '' }],
    ['type inconnu', { ...valid, type: 'tabata' }],
    [
      'réglage manquant',
      { id: 'b', name: 'Boxe', type: 'boxing', prepSeconds: 10, endWarningSeconds: 10, rounds: 6 },
    ],
    [
      'plafond à 0',
      { id: 'f', name: 'FT', type: 'forTime', prepSeconds: 10, endWarningSeconds: 0, capSeconds: 0 },
    ],
  ])('refuse : %s', (_, definition) => {
    expect(timerDefinitionSchema.safeParse(definition).success).toBe(false);
  });
});
