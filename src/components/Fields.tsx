import { Minus, Plus } from 'lucide-react';

const MINUTES = Array.from({ length: 181 }, (_, i) => i);
const SECONDS = Array.from({ length: 60 }, (_, i) => i);
const pad = (n: number) => String(n).padStart(2, '0');

const selectClass =
  'h-16 min-w-20 appearance-none rounded-lg border border-ink bg-paper-raised px-3 text-center text-3xl font-medium tabular-nums';

/**
 * Durée en min:s : deux gros sélecteurs (roue native sur iPhone).
 * `hint` : précision sous le libellé (« 0 = sans »).
 */
export function DurationField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (seconds: number) => void;
  hint?: string;
}) {
  const minutes = Math.floor(value / 60);
  const seconds = value % 60;
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex flex-col">
        <span className="text-lg">{label}</span>
        {hint && <span className="text-sm text-ink-muted">{hint}</span>}
      </div>
      <div className="flex items-center gap-1">
        <select
          aria-label={`${label}, minutes`}
          className={selectClass}
          value={minutes}
          onChange={(e) => onChange(Number(e.target.value) * 60 + seconds)}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="text-3xl font-medium">
          :
        </span>
        <select
          aria-label={`${label}, secondes`}
          className={selectClass}
          value={seconds}
          onChange={(e) => onChange(minutes * 60 + Number(e.target.value))}
        >
          {SECONDS.map((s) => (
            <option key={s} value={s}>
              {pad(s)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

const roundButton =
  'flex size-14 items-center justify-center rounded-full border border-ink bg-paper-raised disabled:opacity-30';

/** Compteur ± (tours, séries...), borné entre `min` et `max`. */
export function CounterField({
  label,
  value,
  onChange,
  min = 1,
  max = 999,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-lg">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`${label}, moins`}
          className={roundButton}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus aria-hidden="true" className="size-6" />
        </button>
        <output aria-label={label} className="w-14 text-center text-3xl font-medium tabular-nums">
          {value}
        </output>
        <button
          type="button"
          aria-label={`${label}, plus`}
          className={roundButton}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          <Plus aria-hidden="true" className="size-6" />
        </button>
      </div>
    </div>
  );
}
