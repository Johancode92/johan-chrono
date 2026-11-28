import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** En-tête d'écran : retour à l'accueil (sauf sur l'accueil), titre, action à droite. */
export function ScreenHeader({
  title,
  back = true,
  action,
}: {
  title: string;
  back?: boolean;
  action?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-1 border-b border-line bg-paper/95 px-2 pt-safe backdrop-blur">
      {back ? (
        <Link
          to="/"
          aria-label="Retour à Mes chronos"
          className="flex size-touch items-center justify-center"
        >
          <ChevronLeft aria-hidden="true" className="size-7" />
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="flex-1 py-3 text-2xl">{title}</h1>
      {action}
    </header>
  );
}
