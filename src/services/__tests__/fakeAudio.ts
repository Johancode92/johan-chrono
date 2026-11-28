/**
 * Faux Web Audio pour les tests du service des sons : jsdom n'a pas
 * d'AudioContext. Le faux enregistre ce que le service lui demande (départs et
 * arrêts d'oscillateurs, fréquences, gain général) et laisse le test piloter
 * l'horloge (`currentTime`) et l'état (`running`, `suspended`, `interrupted`).
 */
import { vi } from 'vitest';

export class FakeParam {
  value = 0;
  setValueAtTime = vi.fn<(v: number, when: number) => this>((v) => {
    this.value = v;
    return this;
  });
  linearRampToValueAtTime = vi.fn<(v: number, when: number) => this>(() => this);
  cancelScheduledValues = vi.fn<(when: number) => this>(() => this);
}

class FakeNode {
  connect = vi.fn<(target: unknown) => unknown>((target) => target);
  disconnect = vi.fn<() => void>();
}

export class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  cancelled = false;
  private endedListeners: (() => void)[] = [];
  start = vi.fn<(when?: number) => void>((when = 0) => {
    this.startedAt = when;
  });
  stop = vi.fn<(when?: number) => void>((when) => {
    // stop() sans argument = annulation immédiate ; avec argument = fin prévue
    if (when === undefined) this.cancelled = true;
    else this.stoppedAt = when;
  });
  addEventListener(type: string, listener: () => void) {
    if (type === 'ended') this.endedListeners.push(listener);
  }
  /** Le test simule la fin naturelle du son. */
  end() {
    for (const listener of this.endedListeners) listener();
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeBufferSource extends FakeNode {
  buffer: unknown = null;
  start = vi.fn<(when?: number) => void>();
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  /** État pris par le contexte quand le service appelle resume(). */
  static stateAfterResume: AudioContextState = 'running';

  currentTime = 0;
  state: AudioContextState = 'suspended';
  destination = new FakeNode();
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  bufferSources: FakeBufferSource[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  createOscillator() {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBuffer() {
    return {};
  }
  createBufferSource() {
    const source = new FakeBufferSource();
    this.bufferSources.push(source);
    return source;
  }
  resume = vi.fn<() => Promise<void>>(async () => {
    this.setState(FakeAudioContext.stateAfterResume);
  });
  close = vi.fn<() => Promise<void>>(async () => {
    this.setState('closed');
  });
  addEventListener(type: string, listener: () => void) {
    if (type === 'statechange') this.listeners.add(listener);
  }
  removeEventListener(type: string, listener: () => void) {
    if (type === 'statechange') this.listeners.delete(listener);
  }
  /** Le test change l'état comme le ferait Safari (appel, arrière-plan). */
  setState(state: AudioContextState) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
  /** Oscillateurs d'un vrai bip, hors bip silencieux de déblocage. */
  beepOscillators() {
    return this.oscillators.filter((o) => o.startedAt !== null);
  }
}

export function resetFakeAudio() {
  FakeAudioContext.instances = [];
  FakeAudioContext.stateAfterResume = 'running';
}

/** Change la visibilité de la page et prévient les écouteurs, comme iOS au retour du fond. */
export function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}
