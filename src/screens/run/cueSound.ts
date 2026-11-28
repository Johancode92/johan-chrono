import type { Cue } from '../../domain';
import type { SoundKind } from '../../services/sound';

/**
 * Le son de chaque signal du moteur. Le début de la préparation est muet :
 * Johan vient de toucher « Démarrer », le 3, 2, 1 puis le « go » suffisent.
 */
export function soundForCue(cue: Cue): SoundKind | null {
  switch (cue.type) {
    case 'countdown':
      return 'countdown';
    case 'endWarning':
      return 'warning';
    case 'finish':
      return 'finish';
    case 'phaseStart':
      if (cue.kind === 'prep') return null;
      return cue.kind === 'work' ? 'phaseStart' : 'phaseRest';
  }
}
