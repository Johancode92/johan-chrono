/**
 * Libellés des chronos : le nombre de tours dans le nom suit le réglage.
 *
 * Ce que ces tests protègent :
 *  - le « × N » (ou « xN », « x N ») du nom suit le nombre de tours quand
 *    Johan le change dans l'éditeur, qu'il ait tapé le nom ou non ;
 *  - seul un nombre égal à l'ancien réglage bouge : rien d'autre dans le nom
 *    (durées, « Max6 », un « × 5 » qui ne correspond pas) ;
 *  - un nom sans nombre de tours reste tel quel.
 *
 * Import du vrai module, jamais de réimplémentation.
 */
import { describe, expect, it } from 'vitest';
import { renameCount } from '../timerLabels';

describe('renameCount', () => {
  it('remplace le « × N » des modèles', () => {
    expect(renameCount('Boxe 3’ / 1’ × 6', 6, 4)).toBe('Boxe 3’ / 1’ × 4');
    expect(renameCount('Tabata 20/10 × 8', 8, 7)).toBe('Tabata 20/10 × 7');
    expect(renameCount('Intervalles 40/20 × 10', 10, 9)).toBe('Intervalles 40/20 × 9');
  });

  it('remplace aussi « x6 », « x 6 » et « X6 » tapés à la main', () => {
    expect(renameCount('Box 3 minutes 1 minute x6', 6, 4)).toBe('Box 3 minutes 1 minute x4');
    expect(renameCount('Box x 6 rounds', 6, 12)).toBe('Box x 12 rounds');
    expect(renameCount('X6 sac', 6, 5)).toBe('X5 sac');
    expect(renameCount('Sac ×6', 6, 5)).toBe('Sac ×5');
  });

  it('ne touche qu’au nombre égal à l’ancien réglage, le dernier s’il y en a plusieurs', () => {
    expect(renameCount('Boxe × 5', 6, 4)).toBe('Boxe × 5');
    expect(renameCount('Circuit x6 × 6', 6, 3)).toBe('Circuit x6 × 3');
    expect(renameCount('Boxe × 16', 1, 2)).toBe('Boxe × 16');
  });

  it('ignore un x collé à un mot', () => {
    expect(renameCount('Max6 x6', 6, 4)).toBe('Max6 x4');
    expect(renameCount('Max6', 6, 4)).toBe('Max6');
  });

  it('un nom sans nombre de tours reste tel quel', () => {
    expect(renameCount('EMOM 10’', 10, 12)).toBe('EMOM 10’');
    expect(renameCount('Boxe du mardi', 6, 5)).toBe('Boxe du mardi');
  });
});
