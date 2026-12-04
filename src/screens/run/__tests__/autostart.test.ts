/**
 * Lancement demandé depuis l'éditeur ou le menu (« Démarrer ») : l'écran de
 * course part tout seul.
 *
 * Ce que ces tests protègent :
 *  - la demande ne sert qu'une fois, et seulement pour ce chrono ;
 *  - dans le geste : contexte audio neuf (sur iPhone, l'ancien pouvait rester
 *    muet après un verrouillage) et écran gardé allumé.
 *
 * Import du vrai module ; les services du navigateur sont espionnés.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sound } from '../../../services/sound';
import { wakeLock } from '../../../services/wakeLock';
import { launchFromGesture, requestAutostart, takeAutostart } from '../autostart';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('demande de lancement', () => {
  it('ne sert qu’une fois', () => {
    requestAutostart('a');
    expect(takeAutostart('a')).toBe(true);
    expect(takeAutostart('a')).toBe(false);
  });

  it('ne lance pas un autre chrono', () => {
    requestAutostart('a');
    expect(takeAutostart('b')).toBe(false);
    expect(takeAutostart('a')).toBe(true);
  });

  it('launchFromGesture : audio neuf, écran allumé, puis la demande', () => {
    const unlock = vi.spyOn(sound, 'unlock').mockResolvedValue(true);
    const acquire = vi.spyOn(wakeLock, 'acquire').mockResolvedValue('active');

    launchFromGesture('c');

    expect(unlock).toHaveBeenCalledWith({ fresh: true });
    expect(acquire).toHaveBeenCalled();
    expect(takeAutostart('c')).toBe(true);
  });
});
