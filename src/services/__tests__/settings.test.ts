/**
 * Les réglages de l'app (volume des bips), lus par l'écran de course (lot 3).
 *
 * Ce que ces tests protègent :
 *  - réglages absents ou illisibles : valeurs par défaut, sans planter et sans
 *    réécrire l'original ;
 *  - un volume enregistré est relu tel quel ; un volume hors de 0..1 est refusé.
 *
 * Stockage : le localStorage de jsdom, vidé avant chaque test. Import du vrai module.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../settings';
import { STORAGE_KEYS } from '../storage';

describe('réglages', () => {
  it('rien d’enregistré : réglages par défaut', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('un volume enregistré est relu', () => {
    expect(saveSettings({ beepVolume: 0.35 })).toBe(true);

    expect(loadSettings()).toEqual({ beepVolume: 0.35 });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)!)).toEqual({
      version: 1,
      beepVolume: 0.35,
    });
  });

  it('illisible : réglages par défaut, original laissé en place', () => {
    localStorage.setItem(STORAGE_KEYS.settings, '{ abîmé');

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(localStorage.getItem(STORAGE_KEYS.settings)).toBe('{ abîmé');
  });

  it('volume hors limites : refusé', () => {
    expect(saveSettings({ beepVolume: 1.5 })).toBe(false);
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('stockage indisponible : défaut, et écriture refusée', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(saveSettings({ beepVolume: 0.5 }, null)).toBe(false);
  });
});
