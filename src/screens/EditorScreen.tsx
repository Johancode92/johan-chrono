import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { z } from 'zod';
import { ActionButton } from '../components/Dialog';
import { CounterField, DurationField } from '../components/Fields';
import { ScreenHeader } from '../components/ScreenHeader';
import { createDefinition, timerDefinitionSchema, type TimerDefinition, type TimerType } from '../domain';
import { useLibrary } from '../services/useLibrary';
import { launchFromGesture } from './run/autostart';
import { countOf, renameCount, TIMER_TYPES, totalLabel, TYPE_LABELS } from './timerLabels';

const FIELD_LABELS: Record<string, string> = {
  prepSeconds: 'Préparation',
  endWarningSeconds: 'Alerte avant la fin',
  workSeconds: 'Travail',
  restSeconds: 'Repos',
  rounds: 'Tours',
  sets: 'Séries',
  setRestSeconds: 'Repos entre séries',
  cooldownSeconds: 'Retour au calme',
  roundSeconds: 'Round',
  intervalSeconds: 'Intervalle',
  intervals: 'Intervalles',
  durationSeconds: 'Durée',
  capSeconds: 'Plafond',
};

/** Le premier problème du chrono, en français. */
function describeIssue(issue: z.core.$ZodIssue): string {
  const field = String(issue.path[0] ?? '');
  if (field === 'name') return 'Donne un nom à ton chrono (60 caractères au plus).';
  const label = FIELD_LABELS[field] ?? 'Réglage';
  if (issue.code === 'too_small') return `${label} : au moins 1 s.`;
  if (issue.code === 'too_big') return `${label} : 3 h au plus.`;
  return `${label} : valeur invalide.`;
}

/**
 * Éditeur : `#/chrono/nouveau` (création) ou `#/chrono/:id` (modification,
 * ouvert d'un tap depuis « Mes chronos »). En bas, « Démarrer » enregistre et
 * lance la course : Johan ajuste ses réglages puis part.
 */
export function EditorScreen() {
  const { id } = useParams();
  const [, store] = useLibrary();
  const existing = id ? store.find(id) : undefined;

  if (id && !existing) {
    return (
      <div className="mx-auto min-h-dvh max-w-md">
        <ScreenHeader title="Chrono introuvable" />
        <main className="flex flex-col gap-4 px-4 py-6">
          <p className="text-ink-muted">Ce chrono n’existe plus.</p>
          <Link to="/" className="underline">
            Retour à Mes chronos
          </Link>
        </main>
      </div>
    );
  }
  return (
    <Editor
      key={id ?? 'nouveau'}
      initial={existing ?? createDefinition('interval', store.newId())}
      isNew={!existing}
    />
  );
}

function Editor({ initial, isNew }: { initial: TimerDefinition; isNew: boolean }) {
  const [{ error }, store] = useLibrary();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<TimerDefinition>(initial);
  const [nameTouched, setNameTouched] = useState(!isNew);
  const [saveFailed, setSaveFailed] = useState(false);

  const update = (patch: Record<string, number | string | null>) =>
    setDraft((d) => {
      const next = { ...d, ...patch } as TimerDefinition;
      // Le « × 6 » du nom suit le nombre de tours
      const [from, to] = [countOf(d), countOf(next)];
      if (from !== null && to !== null && from !== to) next.name = renameCount(next.name, from, to);
      return next;
    });

  const changeType = (type: TimerType) => {
    if (type === draft.type) return;
    const next = createDefinition(type, draft.id);
    setDraft({ ...next, name: nameTouched ? draft.name : next.name, prepSeconds: draft.prepSeconds });
  };

  const parsed = timerDefinitionSchema.safeParse(draft);
  const problem = parsed.success ? null : describeIssue(parsed.error.issues[0]!);

  const save = () => {
    if (!parsed.success) return;
    if (store.save(parsed.data)) navigate('/');
    else setSaveFailed(true);
  };

  /** Enregistre puis lance la course, dans le geste (audio et écran allumé sur iOS). */
  const start = () => {
    if (!parsed.success) return;
    if (!store.save(parsed.data)) {
      setSaveFailed(true);
      return;
    }
    launchFromGesture(parsed.data.id);
    navigate(`/course/${encodeURIComponent(parsed.data.id)}`);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <ScreenHeader title={isNew ? 'Nouveau chrono' : 'Modifier le chrono'} />

      <main className="flex flex-1 flex-col gap-6 px-4 py-4">
        <section aria-label="Type de chrono">
          <div className="grid grid-cols-3 gap-2">
            {TIMER_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={draft.type === type}
                onClick={() => changeType(type)}
                className={`min-h-touch rounded-lg border px-2 py-3 text-base font-medium ${
                  draft.type === type ? 'border-ink bg-ink text-paper' : 'border-line bg-paper-raised'
                }`}
              >
                {TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </section>

        <label className="flex flex-col gap-1">
          <span className="text-lg">Nom</span>
          <input
            value={draft.name}
            maxLength={60}
            onChange={(e) => {
              setNameTouched(true);
              update({ name: e.target.value });
            }}
            className="min-h-touch rounded-lg border border-ink bg-paper-raised px-3 py-3 text-lg"
          />
        </label>

        <section aria-label="Réglages" className="flex flex-col divide-y divide-line">
          <TypeFields draft={draft} update={update} />
          <DurationField
            label="Préparation"
            hint="0 = sans"
            value={draft.prepSeconds}
            onChange={(v) => update({ prepSeconds: v })}
          />
          <DurationField
            label="Alerte avant la fin"
            hint="0 = sans"
            value={draft.endWarningSeconds}
            onChange={(v) => update({ endWarningSeconds: v })}
          />
        </section>
      </main>

      <div className="sticky bottom-0 border-t border-line bg-paper/95 px-4 pt-3 pb-safe backdrop-blur">
        <div className="flex flex-col gap-2 pb-3">
          <p aria-live="polite" className="text-center text-lg">
            {problem ? (
              <span className="text-red-800">{problem}</span>
            ) : (
              <>
                Durée totale{' '}: <strong className="tabular-nums">{totalLabel(draft)}</strong>
                <span className="block text-sm text-ink-muted">préparation comprise</span>
              </>
            )}
          </p>
          {saveFailed && error && (
            <p role="alert" className="text-center text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="grid grid-cols-[2fr_3fr] gap-2">
            <ActionButton disabled={!!problem} onClick={save}>
              Enregistrer
            </ActionButton>
            <ActionButton tone="primary" disabled={!!problem} onClick={start} className="text-lg font-bold">
              <Play aria-hidden="true" className="size-5" />
              Démarrer
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}

type Update = (patch: Record<string, number | string | null>) => void;

function TypeFields({ draft, update }: { draft: TimerDefinition; update: Update }) {
  switch (draft.type) {
    case 'interval':
      return (
        <>
          <DurationField
            label="Travail"
            value={draft.workSeconds}
            onChange={(v) => update({ workSeconds: v })}
          />
          <DurationField
            label="Repos"
            value={draft.restSeconds}
            onChange={(v) => update({ restSeconds: v })}
          />
          <CounterField label="Tours" value={draft.rounds} onChange={(v) => update({ rounds: v })} />
          <CounterField label="Séries" value={draft.sets} onChange={(v) => update({ sets: v })} />
          {draft.sets > 1 && (
            <DurationField
              label="Repos entre séries"
              value={draft.setRestSeconds}
              onChange={(v) => update({ setRestSeconds: v })}
            />
          )}
          <DurationField
            label="Retour au calme"
            hint="0 = sans"
            value={draft.cooldownSeconds}
            onChange={(v) => update({ cooldownSeconds: v })}
          />
        </>
      );
    case 'boxing':
      return (
        <>
          <DurationField
            label="Round"
            value={draft.roundSeconds}
            onChange={(v) => update({ roundSeconds: v })}
          />
          <DurationField
            label="Repos"
            value={draft.restSeconds}
            onChange={(v) => update({ restSeconds: v })}
          />
          <CounterField label="Rounds" value={draft.rounds} onChange={(v) => update({ rounds: v })} />
        </>
      );
    case 'emom':
      return (
        <>
          <DurationField
            label="Intervalle"
            value={draft.intervalSeconds}
            onChange={(v) => update({ intervalSeconds: v })}
          />
          <CounterField
            label="Intervalles"
            value={draft.intervals}
            onChange={(v) => update({ intervals: v })}
          />
        </>
      );
    case 'amrap':
      return (
        <DurationField
          label="Durée"
          value={draft.durationSeconds}
          onChange={(v) => update({ durationSeconds: v })}
        />
      );
    case 'forTime':
      return (
        <>
          <label className="flex min-h-touch items-center justify-between gap-3 py-2">
            <span className="text-lg">Plafond (time cap)</span>
            <input
              type="checkbox"
              className="size-7 accent-ink"
              checked={draft.capSeconds !== null}
              onChange={(e) => update({ capSeconds: e.target.checked ? 900 : null })}
            />
          </label>
          {draft.capSeconds !== null && (
            <DurationField
              label="Plafond"
              value={draft.capSeconds}
              onChange={(v) => update({ capSeconds: v })}
            />
          )}
        </>
      );
  }
}
