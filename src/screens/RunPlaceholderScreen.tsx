import { useParams } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { useLibrary } from '../services/useLibrary';
import { totalLabel, TYPE_LABELS } from './timerLabels';

/** Provisoire (lot 2) : l'écran de course `#/course/:id` arrive au lot 3b, qui remplace ce fichier. */
export function RunPlaceholderScreen() {
  const { id = '' } = useParams();
  const [, store] = useLibrary();
  const timer = store.find(id);

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <ScreenHeader title={timer?.name ?? 'Chrono introuvable'} />
      <main className="flex flex-col gap-2 px-4 py-6">
        {timer ? (
          <>
            <p className="text-lg">
              {TYPE_LABELS[timer.type]} · {totalLabel(timer)}
            </p>
            <p className="text-ink-muted">L’écran de course arrive bientôt.</p>
          </>
        ) : (
          <p className="text-ink-muted">Ce chrono n’existe plus.</p>
        )}
      </main>
    </div>
  );
}
