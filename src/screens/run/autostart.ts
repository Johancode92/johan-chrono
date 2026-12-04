/**
 * Lancement demandé par l'éditeur (« Démarrer » en bas des réglages) : l'écran
 * de course part tout seul, sans second « Démarrer ».
 *
 * L'éditeur débloque l'audio et l'écran allumé dans son propre geste (iOS ne
 * les accorde que pendant un tap), puis pose la demande ici avant de changer
 * d'écran. La demande vit en mémoire et ne sert qu'une fois : un rechargement
 * de la page retombe sur l'écran « Démarrer », jamais sur une course lancée
 * sans geste (donc muette).
 */

import { sound } from '../../services/sound';
import { wakeLock } from '../../services/wakeLock';

let pending: string | null = null;

/** Le prochain écran de course de ce chrono démarrera tout seul. */
export function requestAutostart(timerId: string): void {
  pending = timerId;
}

/** true une seule fois, si un lancement de ce chrono a été demandé. */
export function takeAutostart(timerId: string): boolean {
  if (pending !== timerId) return false;
  pending = null;
  return true;
}

/**
 * À appeler dans le geste (« Démarrer » de l'éditeur ou du menu), juste avant
 * d'ouvrir l'écran de course : contexte audio neuf, écran gardé allumé, et la
 * course partira toute seule.
 */
export function launchFromGesture(timerId: string): void {
  void sound.unlock({ fresh: true });
  void wakeLock.acquire();
  requestAutostart(timerId);
}
