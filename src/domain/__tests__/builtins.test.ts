/**
 * Les 7 modèles fournis (PLAN.md § 4) et les réglages par défaut de l'éditeur.
 *
 * Ce que ces tests protègent :
 *  - les 7 modèles, leurs noms, leurs réglages et leur durée totale ;
 *  - préparation 10 s partout ; alerte de fin 10 s pour la boxe, 1 min pour l'AMRAP et le
 *    For Time (décision de Johan du 28/11/2026), aucune pour les autres ;
 *  - des identifiants stables et uniques (« Remettre les modèles », lot 2) ;
 *  - chaque modèle et chaque réglage par défaut passent le schéma de stockage.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TIMERS, compile, createDefinition, timerDefinitionSchema, totalDurationMs } from '..';

describe('BUILT_IN_TIMERS', () => {
  it('les 7 modèles du plan, dans l’ordre', () => {
    expect(BUILT_IN_TIMERS).toEqual([
      {
        id: 'builtin-tabata',
        name: 'Tabata 20/10 × 8',
        type: 'interval',
        prepSeconds: 10,
        endWarningSeconds: 0,
        workSeconds: 20,
        restSeconds: 10,
        rounds: 8,
        sets: 1,
        setRestSeconds: 0,
        cooldownSeconds: 0,
      },
      {
        id: 'builtin-boxe-3-1',
        name: 'Boxe 3’ / 1’ × 6',
        type: 'boxing',
        prepSeconds: 10,
        endWarningSeconds: 10,
        roundSeconds: 180,
        restSeconds: 60,
        rounds: 6,
      },
      {
        id: 'builtin-boxe-2-1',
        name: 'Boxe 2’ / 1’ × 8',
        type: 'boxing',
        prepSeconds: 10,
        endWarningSeconds: 10,
        roundSeconds: 120,
        restSeconds: 60,
        rounds: 8,
      },
      {
        id: 'builtin-emom-10',
        name: 'EMOM 10’',
        type: 'emom',
        prepSeconds: 10,
        endWarningSeconds: 0,
        intervalSeconds: 60,
        intervals: 10,
      },
      {
        id: 'builtin-amrap-12',
        name: 'AMRAP 12’',
        type: 'amrap',
        prepSeconds: 10,
        endWarningSeconds: 60,
        durationSeconds: 720,
      },
      {
        id: 'builtin-fortime-15',
        name: 'For Time plafond 15’',
        type: 'forTime',
        prepSeconds: 10,
        endWarningSeconds: 60,
        capSeconds: 900,
      },
      {
        id: 'builtin-intervalles-40-20',
        name: 'Intervalles 40/20 × 10',
        type: 'interval',
        prepSeconds: 10,
        endWarningSeconds: 0,
        workSeconds: 40,
        restSeconds: 20,
        rounds: 10,
        sets: 1,
        setRestSeconds: 0,
        cooldownSeconds: 0,
      },
    ]);
  });

  it('durées totales, préparation comprise', () => {
    expect(BUILT_IN_TIMERS.map((timer) => totalDurationMs(compile(timer)))).toEqual([
      240_000, // Tabata : 10 + 8 × 20 + 7 × 10
      1_390_000, // Boxe 3/1 : 10 + 6 × 180 + 5 × 60
      1_390_000, // Boxe 2/1 : 10 + 8 × 120 + 7 × 60
      610_000, // EMOM : 10 + 10 × 60
      730_000, // AMRAP : 10 + 720
      910_000, // For Time : 10 + 900
      590_000, // Intervalles : 10 + 10 × 40 + 9 × 20
    ]);
  });

  it('identifiants uniques, et chaque modèle passe le schéma', () => {
    expect(new Set(BUILT_IN_TIMERS.map((timer) => timer.id)).size).toBe(7);
    for (const timer of BUILT_IN_TIMERS) {
      expect(timerDefinitionSchema.safeParse(timer).success).toBe(true);
    }
  });
});

describe('createDefinition', () => {
  it.each([
    [
      'interval',
      {
        name: 'Intervalles',
        prepSeconds: 10,
        endWarningSeconds: 0,
        workSeconds: 40,
        restSeconds: 20,
        rounds: 10,
        sets: 1,
        setRestSeconds: 60,
        cooldownSeconds: 0,
      },
    ],
    [
      'boxing',
      { name: 'Boxe', prepSeconds: 10, endWarningSeconds: 10, roundSeconds: 180, restSeconds: 60, rounds: 6 },
    ],
    ['emom', { name: 'EMOM', prepSeconds: 10, endWarningSeconds: 0, intervalSeconds: 60, intervals: 10 }],
    ['amrap', { name: 'AMRAP', prepSeconds: 10, endWarningSeconds: 60, durationSeconds: 720 }],
    ['forTime', { name: 'For Time', prepSeconds: 10, endWarningSeconds: 60, capSeconds: 900 }],
  ] as const)('réglages par défaut d’un nouveau chrono %s', (type, expected) => {
    const definition = createDefinition(type, 'nouvel-id');
    expect(definition).toEqual({ id: 'nouvel-id', type, ...expected });
    expect(timerDefinitionSchema.safeParse(definition).success).toBe(true);
  });
});
