import { Copy, Ellipsis, Play, Plus, Settings, Trash, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ActionButton, Dialog } from '../components/Dialog';
import { ScreenHeader } from '../components/ScreenHeader';
import type { TimerDefinition } from '../domain';
import { useLibrary } from '../services/useLibrary';
import { launchFromGesture } from './run/autostart';
import { totalLabel, TYPE_LABELS } from './timerLabels';

/**
 * Accueil « Mes chronos » : un tap ouvre les réglages du chrono (« Démarrer »
 * en bas), le menu « ⋯ » le lance tout de suite, le duplique ou le supprime.
 */
export function HomeScreen() {
  const [{ timers, quarantine, error }, store] = useLibrary();
  const navigate = useNavigate();
  const [menuFor, setMenuFor] = useState<TimerDefinition | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TimerDefinition | null>(null);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <ScreenHeader
        title="Mes chronos"
        back={false}
        action={
          <Link to="/reglages" aria-label="Réglages" className="flex size-touch items-center justify-center">
            <Settings aria-hidden="true" className="size-6" />
          </Link>
        }
      />

      <main className="flex flex-1 flex-col gap-3 px-4 py-4">
        {error && (
          <p role="alert" className="flex gap-2 rounded-lg border border-red-800 bg-paper-raised p-3 text-sm">
            <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-red-800" />
            {error}
          </p>
        )}
        {quarantine.length > 0 && (
          <output className="flex gap-2 rounded-lg border border-ink bg-paper-raised p-3 text-sm">
            <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
            <span>
              Des données abîmées ont été mises de côté.{' '}
              <Link to="/reglages" className="underline">
                Voir dans les réglages
              </Link>
            </span>
          </output>
        )}

        {timers.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <p className="text-ink-muted">Aucun chrono pour l’instant.</p>
            <ActionButton onClick={() => store.restoreBuiltIns()}>Remettre les modèles</ActionButton>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" aria-label="Chronos">
            {timers.map((timer) => (
              <li key={timer.id} className="flex items-stretch rounded-xl border border-line bg-paper-raised">
                <Link
                  to={`/chrono/${encodeURIComponent(timer.id)}`}
                  className="flex min-h-16 flex-1 flex-col justify-center px-4 py-3"
                >
                  <span className="text-lg leading-tight font-medium">{timer.name}</span>
                  <span className="text-sm text-ink-muted">
                    {TYPE_LABELS[timer.type]} · {totalLabel(timer)}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={`Options de ${timer.name}`}
                  onClick={() => setMenuFor(timer)}
                  className="flex w-14 items-center justify-center border-l border-line"
                >
                  <Ellipsis aria-hidden="true" className="size-6" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <div className="sticky bottom-0 bg-paper/95 px-4 pt-2 pb-safe backdrop-blur">
        <div className="pb-3">
          <ActionButton tone="primary" onClick={() => navigate('/chrono/nouveau')}>
            <Plus aria-hidden="true" className="size-5" />
            Nouveau chrono
          </ActionButton>
        </div>
      </div>

      {menuFor && (
        <Dialog title={menuFor.name} onClose={() => setMenuFor(null)}>
          <ActionButton
            tone="primary"
            onClick={() => {
              // Dans le geste : audio et écran allumé, puis la course part seule
              launchFromGesture(menuFor.id);
              navigate(`/course/${encodeURIComponent(menuFor.id)}`);
            }}
          >
            <Play aria-hidden="true" className="size-5" />
            Démarrer
          </ActionButton>
          <ActionButton
            onClick={() => {
              store.duplicate(menuFor.id);
              setMenuFor(null);
            }}
          >
            <Copy aria-hidden="true" className="size-5" />
            Dupliquer
          </ActionButton>
          <ActionButton
            tone="danger"
            onClick={() => {
              setConfirmDelete(menuFor);
              setMenuFor(null);
            }}
          >
            <Trash aria-hidden="true" className="size-5" />
            Supprimer
          </ActionButton>
          <ActionButton className="border-0" onClick={() => setMenuFor(null)}>
            Annuler
          </ActionButton>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog title={`Supprimer « ${confirmDelete.name} » ?`} onClose={() => setConfirmDelete(null)}>
          <p className="px-1 pb-2 text-ink-muted">Ce chrono disparaît de ta liste.</p>
          <ActionButton
            tone="danger"
            onClick={() => {
              store.remove(confirmDelete.id);
              setConfirmDelete(null);
            }}
          >
            Supprimer
          </ActionButton>
          <ActionButton onClick={() => setConfirmDelete(null)}>Annuler</ActionButton>
        </Dialog>
      )}
    </div>
  );
}
