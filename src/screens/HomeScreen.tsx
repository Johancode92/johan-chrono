import { Timer } from 'lucide-react';

/** Accueil provisoire (lot 0) : la liste « Mes chronos » arrive au lot 2. */
export function HomeScreen() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 pt-safe pb-safe text-center">
      <Timer aria-hidden="true" className="size-12" strokeWidth={1.5} />
      <h1 className="text-4xl">JG Chrono</h1>
      <p className="text-ink-muted">Tes chronos arrivent bientôt.</p>
    </main>
  );
}
