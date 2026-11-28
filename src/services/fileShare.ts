export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Donne un fichier JSON à l'utilisateur : feuille de partage iOS si elle
 * accepte les fichiers (enregistrer dans Fichiers, AirDrop, mail...), sinon
 * téléchargement. À appeler directement dans le geste (tap), sans `await`
 * avant : Safari refuse le partage hors d'un geste.
 */
export async function shareOrDownload(filename: string, text: string, title: string): Promise<ShareOutcome> {
  const file = new File([text], filename, { type: 'application/json' });
  const nav = globalThis.navigator;
  if (nav?.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // partage refusé pour une autre raison : on retombe sur le téléchargement
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Nom du fichier d'export du jour : `jg-chrono-AAAA-MM-JJ.json`. */
export function exportFilename(date: Date, prefix = 'jg-chrono'): string {
  return `${prefix}-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
