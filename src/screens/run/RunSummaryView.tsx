import { formatClock, type Phase, type RunSummary, type TimerDefinition } from '../../domain';

interface RunSummaryViewProps {
  definition: TimerDefinition;
  phases: readonly Phase[];
  summary: RunSummary;
  onRestart: () => void;
  onBack: () => void;
}

const buttonClass = 'min-h-touch-run flex-1 rounded-2xl text-xl font-bold active:opacity-80';

/** Résumé de fin : durée, tours et temps intermédiaires (AMRAP, For Time). */
export function RunSummaryView({ definition, phases, summary, onRestart, onBack }: RunSummaryViewProps) {
  const countsLaps = phases.some((phase) => phase.tapLaps);
  const title = summary.timeCapped
    ? 'Temps limite atteint'
    : summary.status === 'stopped'
      ? 'Arrêté'
      : 'Terminé';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 pt-safe pb-safe">
      <header className="pt-6">
        <p className="text-lg text-ink-muted">{definition.name}</p>
        <h1 className="text-5xl">{title}</h1>
      </header>

      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl bg-paper-raised p-4">
          <dt className="text-ink-muted">Durée</dt>
          <dd className="text-4xl font-bold tabular-nums">{formatClock(summary.durationMs / 1000)}</dd>
        </div>
        {countsLaps && (
          <div className="rounded-2xl bg-paper-raised p-4">
            <dt className="text-ink-muted">Tours</dt>
            <dd className="text-4xl font-bold tabular-nums">{summary.laps.length}</dd>
          </div>
        )}
      </dl>

      {summary.laps.length > 0 && (
        <section aria-labelledby="splits" className="flex min-h-0 flex-col gap-2">
          <h2 id="splits" className="text-2xl">
            Temps intermédiaires
          </h2>
          <table className="w-full text-lg tabular-nums">
            <thead className="text-left text-sm text-ink-muted">
              <tr>
                <th className="py-1 font-normal">Tour</th>
                <th className="py-1 font-normal">À</th>
                <th className="py-1 text-right font-normal">Durée du tour</th>
              </tr>
            </thead>
            <tbody>
              {summary.laps.map((lap) => (
                <tr key={lap.number} className="border-t border-line">
                  <td className="py-2">{lap.number}</td>
                  <td className="py-2">{formatClock(lap.atMs / 1000)}</td>
                  <td className="py-2 text-right">{formatClock(lap.splitMs / 1000)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="mt-auto flex gap-3 pb-6">
        <button type="button" className={`${buttonClass} border-2 border-ink`} onClick={onBack}>
          Retour
        </button>
        <button type="button" className={`${buttonClass} bg-ink text-paper`} onClick={onRestart}>
          Recommencer
        </button>
      </div>
    </main>
  );
}
