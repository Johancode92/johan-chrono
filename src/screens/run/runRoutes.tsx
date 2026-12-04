import type { RouteObject } from 'react-router';
import { Link, useParams } from 'react-router';
import { BUILT_IN_TIMERS, type TimerDefinition } from '../../domain';
import { useLibraryStore } from '../../services/useLibrary';
import { loadBuiltInTimer, loadTimer } from './loadTimer';
import { RunScreen } from './RunScreen';

/**
 * Routes de l'écran de course (lot 3b), rangées à part pour garder
 * `routes.tsx` simple à fusionner avec le lot 2 :
 *  - `course/:id` : le chrono enregistré, lancé depuis « Mes chronos » ;
 *  - `course/modele` et `course/modele/:index` : provisoires, pour essayer les
 *    modèles fournis sans la bibliothèque.
 */
export const runRoutes: RouteObject[] = [
  { path: 'course/modele', element: <BuiltInList /> },
  { path: 'course/modele/:index', element: <BuiltInRun /> },
  { path: 'course/:id', element: <StoredRun /> },
];

function StoredRun() {
  const { id = '' } = useParams();
  // La même bibliothèque que l'éditeur : un chrono qu'il vient d'enregistrer est là
  const store = useLibraryStore();
  return <RunOrMissing key={id} definition={loadTimer(id, store)} />;
}

function BuiltInRun() {
  const { index = '' } = useParams();
  return <RunOrMissing key={index} definition={loadBuiltInTimer(index)} />;
}

function RunOrMissing({ definition }: { definition: TimerDefinition | null }) {
  if (definition) return <RunScreen definition={definition} />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pt-safe pb-safe">
      <h1 className="pt-6 text-4xl">Chrono introuvable</h1>
      <p className="text-ink-muted">Ce chrono n’existe plus.</p>
      <Link to="/" className="inline-flex min-h-touch items-center underline">
        Retour
      </Link>
    </main>
  );
}

/** Provisoire : les modèles fournis, d'un tap, en attendant « Mes chronos ». */
function BuiltInList() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pt-safe pb-safe">
      <h1 className="pt-6 text-4xl">Essayer un modèle</h1>
      <ul className="flex flex-col gap-2">
        {BUILT_IN_TIMERS.map((timer, index) => (
          <li key={timer.id}>
            <Link
              to={`/course/modele/${index}`}
              className="flex min-h-touch-run items-center rounded-2xl border border-line bg-paper-raised px-4 text-xl font-semibold active:bg-line"
            >
              {timer.name}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
