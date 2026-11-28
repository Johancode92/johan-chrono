import { Download, RotateCcw, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { ActionButton, Dialog } from '../components/Dialog';
import { ScreenHeader } from '../components/ScreenHeader';
import { parseTimerFile, serializeTimerFile, type TimerDefinition } from '../domain';
import { exportFilename, shareOrDownload } from '../services/fileShare';
import type { QuarantineEntry } from '../services/library';
import { loadSettings, saveSettings } from '../services/settings';
import { useLibrary } from '../services/useLibrary';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Réglages : volume des bips, export et import des chronos, modèles, données mises de côté. */
export function SettingsScreen() {
  const [{ timers, quarantine }, store] = useLibrary();
  const [volume, setVolume] = useState(() => Math.round(loadSettings().beepVolume * 100));
  const [message, setMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<TimerDefinition[] | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [toDelete, setToDelete] = useState<QuarantineEntry | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const changeVolume = (value: number) => {
    setVolume(value);
    if (!saveSettings({ beepVolume: value / 100 }))
      setMessage('Volume non enregistré : le stockage a refusé.');
  };

  const exportTimers = () => {
    void shareOrDownload(exportFilename(new Date()), serializeTimerFile(timers), 'Mes chronos').then(
      (outcome) => {
        if (outcome !== 'cancelled')
          setMessage(`${plural(timers.length, 'chrono')} exporté${timers.length > 1 ? 's' : ''}.`);
      },
    );
  };

  const readImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = parseTimerFile(await file.text());
    if (result.ok) {
      setMessage(null);
      setPendingImport(result.timers);
    } else {
      setMessage(`Import refusé. ${result.error}`);
    }
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    const ok = store.importTimers(pendingImport, mode);
    setMessage(
      ok
        ? `${plural(pendingImport.length, 'chrono')} importé${pendingImport.length > 1 ? 's' : ''}.`
        : 'Import impossible : le stockage a refusé.',
    );
    setPendingImport(null);
    setConfirmReplace(false);
  };

  const restore = () => {
    const count = store.restoreBuiltIns();
    if (count === null) setMessage('Impossible : le stockage a refusé.');
    else
      setMessage(
        count === 0
          ? 'Tous les modèles sont déjà là.'
          : `${plural(count, 'modèle')} recréé${count > 1 ? 's' : ''}.`,
      );
  };

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-safe">
      <ScreenHeader title="Réglages" />

      <main className="flex flex-col gap-8 px-4 py-6">
        {message && <output className="rounded-lg border border-ink bg-paper-raised p-3">{message}</output>}

        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Bips</h2>
          <label className="flex flex-col gap-2">
            <span className="flex justify-between text-lg">
              Volume des bips{' '}
              <span className="tabular-nums">
                {volume}
                {' '}%
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              className="h-touch w-full accent-ink"
            />
          </label>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Mes chronos</h2>
          <ActionButton onClick={exportTimers}>
            <Upload aria-hidden="true" className="size-5" />
            Exporter mes chronos
          </ActionButton>
          <ActionButton onClick={() => fileInput.current?.click()}>
            <Download aria-hidden="true" className="size-5" />
            Importer un fichier
          </ActionButton>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Fichier de chronos à importer"
            className="hidden"
            onChange={(e) => void readImport(e)}
          />
          <ActionButton onClick={restore}>
            <RotateCcw aria-hidden="true" className="size-5" />
            Remettre les modèles
          </ActionButton>
          <p className="text-sm text-ink-muted">
            Recrée les modèles que tu as supprimés. Ceux que tu as modifiés ne changent pas.
          </p>
        </section>

        {quarantine.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl">Données mises de côté</h2>
            <p className="text-sm text-ink-muted">
              Ces données étaient abîmées. Elles sont gardées telles quelles : exporte-les pour les récupérer.
            </p>
            <ul className="flex flex-col gap-3">
              {quarantine.map((entry) => (
                <li
                  key={entry.key}
                  className="flex flex-col gap-2 rounded-xl border border-line bg-paper-raised p-3"
                >
                  <span>
                    {formatDate(entry.savedAt)} · {entry.reason}
                  </span>
                  <div className="flex gap-2">
                    <ActionButton
                      onClick={() =>
                        void shareOrDownload(
                          exportFilename(new Date(entry.savedAt), 'jg-chrono-donnees-abimees'),
                          entry.raw,
                          'Données abîmées',
                        )
                      }
                    >
                      Exporter
                    </ActionButton>
                    <ActionButton onClick={() => setToDelete(entry)}>Effacer</ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {pendingImport && !confirmReplace && (
        <Dialog
          title={`${plural(pendingImport.length, 'chrono')} dans le fichier`}
          onClose={() => setPendingImport(null)}
        >
          <ActionButton tone="primary" onClick={() => applyImport('merge')}>
            Fusionner avec mes chronos
          </ActionButton>
          <p className="px-1 pb-2 text-sm text-ink-muted">
            Un chrono déjà là est remplacé par celui du fichier ; les autres s’ajoutent.
          </p>
          <ActionButton onClick={() => setConfirmReplace(true)}>Remplacer mes chronos</ActionButton>
          <ActionButton className="border-0" onClick={() => setPendingImport(null)}>
            Annuler
          </ActionButton>
        </Dialog>
      )}

      {pendingImport && confirmReplace && (
        <Dialog title="Remplacer tous tes chronos ?" onClose={() => setConfirmReplace(false)}>
          <p className="px-1 pb-2 text-ink-muted">
            Tes {plural(timers.length, 'chrono')} actuels disparaissent, remplacés par ceux du fichier.
          </p>
          <ActionButton tone="danger" onClick={() => applyImport('replace')}>
            Remplacer
          </ActionButton>
          <ActionButton onClick={() => setConfirmReplace(false)}>Annuler</ActionButton>
        </Dialog>
      )}

      {toDelete && (
        <Dialog title="Effacer ces données ?" onClose={() => setToDelete(null)}>
          <p className="px-1 pb-2 text-ink-muted">Elles ne pourront plus être récupérées.</p>
          <ActionButton
            tone="danger"
            onClick={() => {
              store.deleteQuarantine(toDelete.key);
              setToDelete(null);
            }}
          >
            Effacer
          </ActionButton>
          <ActionButton onClick={() => setToDelete(null)}>Annuler</ActionButton>
        </Dialog>
      )}
    </div>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
