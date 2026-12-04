import { Pause, Play, SkipBack, SkipForward, Square, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatClock, totalDurationMs, type Phase, type PhaseKind, type TimerDefinition } from '../../domain';
import { useLibraryStore } from '../../services/useLibrary';
import { wakeLock } from '../../services/wakeLock';
import { takeAutostart } from './autostart';
import { createRunController, type RunController, type RunControllerEnv } from './runController';
import { RunSummaryView } from './RunSummaryView';

const PHASE_BG: Record<PhaseKind, string> = {
  prep: 'bg-phase-prep',
  work: 'bg-phase-work',
  rest: 'bg-phase-rest',
  setRest: 'bg-phase-set-rest',
  cooldown: 'bg-phase-cooldown',
};

/** Libellé affiché : celui du déroulé, sauf le repos entre séries, distingué du repos. */
export function phaseLabel(phase: Phase): string {
  return phase.kind === 'setRest' ? 'REPOS SÉRIE' : phase.label;
}

const controlClass =
  'flex min-h-touch-run min-w-touch-run flex-col items-center justify-center gap-1 rounded-2xl bg-white/20 px-2 text-sm font-semibold active:bg-white/40 disabled:opacity-40';

interface RunScreenProps {
  definition: TimerDefinition;
  /** Pour les tests : horloge, sons et écran allumé simulés. */
  env?: RunControllerEnv;
}

export function RunScreen({ definition, env }: RunScreenProps) {
  const controller = useMemo(() => createRunController(definition, env), [definition, env]);
  useEffect(() => {
    const disconnect = controller.connect();
    // Lancé depuis l'éditeur : l'audio est déjà débloqué dans son geste, on ne le recrée pas
    if (takeAutostart(definition.id)) controller.start({ freshAudio: false });
    return disconnect;
  }, [controller, definition.id]);
  const view = useSyncExternalStore(controller.subscribe, controller.getView);
  const navigate = useNavigate();
  const store = useLibraryStore();
  const back = () => void navigate('/');
  /** Le chrono couru : celui reçu, ou réglé depuis le résumé (autre nombre de tours). */
  const [current, setCurrent] = useState(definition);

  const restart = useCallback(
    (next: TimerDefinition) => {
      if (next === current) return controller.restart();
      // Comme « Démarrer » dans l'éditeur : le réglage est gardé pour la prochaine fois
      if (store.find(next.id)) store.save(next);
      setCurrent(next);
      controller.restart(next);
    },
    [controller, current, store],
  );

  if (view.summary) {
    return (
      <RunSummaryView
        definition={current}
        phases={controller.phases}
        summary={view.summary}
        onRestart={restart}
        onBack={back}
      />
    );
  }
  if (view.run.status === 'ready') return <ReadyView definition={current} controller={controller} />;
  return <RunningView definition={current} controller={controller} />;
}

function ReadyView({ definition, controller }: { definition: TimerDefinition; controller: RunController }) {
  const total = totalDurationMs(controller.phases);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 pt-safe pb-safe">
      <header className="pt-6">
        <Link to="/" className="inline-flex min-h-touch items-center text-ink-muted underline">
          Retour
        </Link>
        <h1 className="mt-2 text-4xl">{definition.name}</h1>
        <p className="mt-1 text-lg text-ink-muted">
          {total === null ? 'Sans plafond' : `Durée totale : ${formatClock(total / 1000)}`}
        </p>
      </header>
      <div className="flex flex-1 items-center">
        <button
          type="button"
          onClick={() => controller.start()}
          className="min-h-40 w-full rounded-3xl bg-ink text-4xl font-bold text-paper active:opacity-80"
        >
          Démarrer
        </button>
      </div>
      <p className="pb-6 text-center text-sm text-ink-muted">
        Monte le son de l’iPhone : les bips passent par-dessus ta musique.
      </p>
    </main>
  );
}

function RunningView({ definition, controller }: { definition: TimerDefinition; controller: RunController }) {
  const { run, snap, soundOff } = useSyncExternalStore(controller.subscribe, controller.getView);
  const lockStatus = useSyncExternalStore(wakeLock.subscribe, () => wakeLock.status);
  const [confirmStop, setConfirmStop] = useState(false);
  const { phase } = snap;
  const paused = run.status === 'paused';
  const total = totalDurationMs(controller.phases);
  const isLast = snap.phaseIndex === controller.phases.length - 1;
  const clock = formatClock(snap.displaySeconds);

  return (
    <main
      className={`fixed inset-0 flex touch-manipulation flex-col gap-3 p-safe-run text-white select-none landscape:flex-row ${PHASE_BG[phase.kind]}`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-4xl leading-none font-black tracking-wide" data-testid="phase-label">
              {phaseLabel(phase)}
            </p>
            {paused && <p className="mt-2 text-xl font-bold">EN PAUSE</p>}
          </div>
          <div className="text-right text-2xl leading-tight font-bold tabular-nums">
            {phase.totalRounds > 1 && (
              <p>
                {definition.type === 'boxing' ? 'Round' : 'Tour'} {phase.round}/{phase.totalRounds}
              </p>
            )}
            {phase.totalSets > 1 && (
              <p>
                Série {phase.set}/{phase.totalSets}
              </p>
            )}
          </div>
        </header>

        {soundOff && (
          <button
            type="button"
            onClick={controller.reviveSound}
            className="flex min-h-touch-run items-center justify-center gap-3 rounded-2xl bg-black/75 px-4 text-xl font-bold active:bg-black/90"
          >
            <VolumeX aria-hidden="true" className="size-8 shrink-0" />
            Son coupé{'\u00a0'}: touche ici pour le remettre
          </button>
        )}

        {phase.tapLaps ? (
          <button
            type="button"
            onClick={controller.tap}
            aria-label={`Ajouter un tour (${run.laps.length})`}
            className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl bg-white/10 active:bg-white/25"
          >
            <Clock value={clock} />
            <span className="text-3xl font-bold">
              Tours{' '}: <span data-testid="lap-count">{run.laps.length}</span>
            </span>
            <span className="text-base opacity-80">Touche pour ajouter un tour</span>
          </button>
        ) : (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <Clock value={clock} />
          </div>
        )}

        <div className="flex flex-col gap-1">
          {snap.progress !== null && (
            <progress
              aria-label="Progression"
              max={1}
              value={snap.progress}
              className="h-3 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-white [&::-webkit-progress-bar]:bg-white/25 [&::-webkit-progress-value]:bg-white"
            />
          )}
          <p className="flex justify-between text-lg font-semibold tabular-nums">
            <span>
              {total !== null && `Reste ${formatClock(Math.ceil((total - snap.elapsedMs) / 1000))}`}
            </span>
            {(lockStatus === 'unsupported' || lockStatus === 'error') && (
              <span className="text-base">Écran non gardé allumé</span>
            )}
          </p>
        </div>
      </div>

      <nav
        aria-label="Commandes"
        className="grid grid-cols-4 gap-3 landscape:w-64 landscape:grid-cols-2 landscape:content-center"
      >
        <button type="button" className={controlClass} onClick={controller.previous}>
          <SkipBack aria-hidden="true" className="size-9" />
          Précédente
        </button>
        {paused ? (
          <button type="button" className={controlClass} onClick={controller.resume}>
            <Play aria-hidden="true" className="size-9" />
            Reprendre
          </button>
        ) : (
          <button type="button" className={controlClass} onClick={controller.pause}>
            <Pause aria-hidden="true" className="size-9" />
            Pause
          </button>
        )}
        <button type="button" className={controlClass} onClick={controller.next}>
          <SkipForward aria-hidden="true" className="size-9" />
          {isLast ? 'Terminer' : 'Suivante'}
        </button>
        <button type="button" className={controlClass} onClick={() => setConfirmStop(true)}>
          <Square aria-hidden="true" className="size-9" />
          Arrêter
        </button>
      </nav>

      {confirmStop && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-6">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="stop-title"
            className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-paper-raised p-6 text-ink"
          >
            <h2 id="stop-title" className="text-3xl">
              Arrêter le chrono{' '}?
            </h2>
            <button
              type="button"
              className="min-h-touch-run rounded-2xl bg-ink text-xl font-bold text-paper active:opacity-80"
              onClick={() => {
                setConfirmStop(false);
                controller.stop();
              }}
            >
              Oui, arrêter
            </button>
            <button
              type="button"
              className="min-h-touch-run rounded-2xl border-2 border-ink text-xl font-bold active:bg-line"
              onClick={() => setConfirmStop(false)}
            >
              Continuer
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

/** Chiffres géants : la plus grande taille qui tient, en portrait comme en paysage. */
function Clock({ value }: { value: string }) {
  return (
    <p
      role="timer"
      aria-label="Temps"
      className="leading-none font-black tabular-nums"
      style={{
        fontSize: `min(${value.length > 4 ? 26 : 34}vw, ${value.length > 4 ? 45 : 55}dvh)`,
      }}
    >
      {value}
    </p>
  );
}
