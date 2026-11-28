import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Feuille posée en bas de l'écran (à portée de pouce). Échap ou tap à côté : fermer. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const titleId = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // Une seule fois à l'ouverture : focus dans la feuille, Échap, focus rendu à la fermeture
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('button, [href], input, select')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fermer"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      <dialog
        open
        ref={panel}
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative m-0 w-full max-w-md rounded-t-2xl border border-line bg-paper-raised px-4 pt-5 pb-safe text-ink shadow-lg"
      >
        <h2 id={titleId} className="mb-4 px-1 text-xl">
          {title}
        </h2>
        <div className="flex flex-col gap-2 pb-4">{children}</div>
      </dialog>
    </div>
  );
}

type Tone = 'primary' | 'secondary' | 'danger';

const TONES: Record<Tone, string> = {
  primary: 'bg-ink text-paper',
  secondary: 'border border-ink bg-paper-raised text-ink',
  danger: 'bg-red-800 text-paper',
};

/** Bouton pleine largeur, cible tactile confortable. */
export function ActionButton({
  tone = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type="button"
      className={`flex min-h-touch w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-base font-medium disabled:opacity-40 ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}
