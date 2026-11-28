const pad = (n: number) => String(n).padStart(2, '0');

/** Durée en secondes affichée « m:ss », ou « h:mm:ss » à partir d'une heure. */
export function formatClock(seconds: number): string {
  const total = Math.max(Math.floor(seconds), 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
