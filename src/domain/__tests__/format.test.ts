/**
 * L'affichage d'une durée en minutes et secondes : `formatClock(secondes)`,
 * partagé par l'éditeur (durée totale, lot 2) et l'écran de course (lot 3).
 *
 * Ce que ces tests protègent :
 *  - « m:ss » sous l'heure, « h:mm:ss » au-delà ;
 *  - les secondes toujours sur deux chiffres ;
 *  - une valeur négative ou décimale ne casse pas l'affichage.
 *
 * Import du vrai module (API publique de src/domain), jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import { formatClock } from '..';

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [65, '1:05'],
    [600, '10:00'],
    [3_599, '59:59'],
    [3_600, '1:00:00'],
    [3_725, '1:02:05'],
  ])('%i s s’affiche « %s »', (seconds, expected) => {
    expect(formatClock(seconds)).toBe(expected);
  });

  it('une valeur négative s’affiche 0:00, une décimale est tronquée', () => {
    expect(formatClock(-3)).toBe('0:00');
    expect(formatClock(9.9)).toBe('0:09');
  });
});
