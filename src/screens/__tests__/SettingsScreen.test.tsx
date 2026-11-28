/**
 * Les réglages (lot 2) : volume des bips, export et import des chronos,
 * « Remettre les modèles », données mises de côté.
 *
 * Ce que ces tests protègent :
 *  - le volume choisi est enregistré pour l'écran de course ;
 *  - l'export passe par la feuille de partage si elle accepte les fichiers,
 *    sinon par un téléchargement, avec un fichier relisible par l'import ;
 *  - un fichier invalide est refusé sans rien toucher ;
 *  - un fichier valide : choix entre fusionner et remplacer, remplacer
 *    demande confirmation ;
 *  - « Remettre les modèles » dit combien de modèles reviennent ;
 *  - les données mises de côté s'affichent et ne s'effacent qu'après confirmation.
 *
 * Navigateur mocké à sa frontière : `navigator.share`, `URL.createObjectURL`.
 */
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createDefinition, parseTimerFile, serializeTimerFile } from '../../domain';
import { loadSettings } from '../../services/settings';
import { STORAGE_KEYS } from '../../services/storage';
import { renderApp } from '../../test/renderApp';

const boxe = { ...createDefinition('boxing', 'perso-1'), name: 'Boxe du lundi' };
const jsonFile = (text: string) => new File([text], 'chronos.json', { type: 'application/json' });
const importInput = () => screen.getByLabelText('Fichier de chronos à importer');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Réglages', () => {
  it('le volume des bips est enregistré', () => {
    renderApp('/reglages');
    const slider = screen.getByRole('slider', { name: /Volume des bips/ });

    // un curseur ne se tape pas au clavier : on fixe la valeur comme le ferait le doigt
    slider.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slider, '40');
    slider.dispatchEvent(new Event('input', { bubbles: true }));

    expect(loadSettings().beepVolume).toBe(0.4);
    expect(screen.getByText('40 %')).toBeInTheDocument();
  });

  it('export : feuille de partage avec un fichier relisible', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    const { user } = renderApp('/reglages');

    await user.click(screen.getByRole('button', { name: 'Exporter mes chronos' }));

    const file = share.mock.calls[0]![0].files![0]!;
    expect(file.name).toMatch(/^jg-chrono-\d{4}-\d{2}-\d{2}\.json$/);
    const parsed = parseTimerFile(await file.text());
    expect(parsed.ok && parsed.timers).toHaveLength(7);
    expect(await screen.findByText('7 chronos exportés.')).toBeInTheDocument();
  });

  it('export sans feuille de partage : téléchargement', async () => {
    vi.stubGlobal('navigator', { ...navigator, canShare: undefined, share: undefined });
    // jsdom n'a pas createObjectURL : posé le temps du test
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:x');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    onTestFinished(() => {
      Reflect.deleteProperty(URL, 'createObjectURL');
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { user } = renderApp('/reglages');

    await user.click(screen.getByRole('button', { name: 'Exporter mes chronos' }));

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
  });

  it('import d’un fichier invalide : refusé, rien ne change', async () => {
    const { user, store } = renderApp('/reglages');

    await user.upload(importInput(), jsonFile('{"version":1,"timers":[{"id":"x"}]}'));

    expect(await screen.findByText(/Import refusé/)).toBeInTheDocument();
    expect(store.getSnapshot().timers).toHaveLength(7);
  });

  it('import : fusionner ajoute les chronos du fichier', async () => {
    const { user, store } = renderApp('/reglages');

    await user.upload(importInput(), jsonFile(serializeTimerFile([boxe])));
    const dialog = await screen.findByRole('dialog', { name: '1 chrono dans le fichier' });
    await user.click(within(dialog).getByRole('button', { name: 'Fusionner avec mes chronos' }));

    expect(store.getSnapshot().timers).toHaveLength(8);
    expect(screen.getByText('1 chrono importé.')).toBeInTheDocument();
  });

  it('import : remplacer demande confirmation', async () => {
    const { user, store } = renderApp('/reglages');

    await user.upload(importInput(), jsonFile(serializeTimerFile([boxe])));
    await user.click(await screen.findByRole('button', { name: 'Remplacer mes chronos' }));
    const confirm = screen.getByRole('dialog', { name: 'Remplacer tous tes chronos ?' });
    expect(store.getSnapshot().timers).toHaveLength(7);
    await user.click(within(confirm).getByRole('button', { name: 'Remplacer' }));

    expect(store.getSnapshot().timers).toEqual([boxe]);
  });

  it('« Remettre les modèles » dit combien reviennent', async () => {
    localStorage.setItem(STORAGE_KEYS.timers, serializeTimerFile([boxe]));
    const { user } = renderApp('/reglages');

    await user.click(screen.getByRole('button', { name: 'Remettre les modèles' }));
    expect(screen.getByText('7 modèles recréés.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remettre les modèles' }));
    expect(screen.getByText('Tous les modèles sont déjà là.')).toBeInTheDocument();
  });

  it('données mises de côté : affichées, effacées seulement après confirmation', async () => {
    localStorage.setItem(STORAGE_KEYS.timers, '{ abîmé');
    const { user, store } = renderApp('/reglages');

    expect(screen.getByRole('heading', { name: 'Données mises de côté' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Effacer' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(store.getSnapshot().quarantine).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Effacer' }));
    const confirm = screen.getByRole('dialog', { name: 'Effacer ces données ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Effacer' }));

    expect(store.getSnapshot().quarantine).toEqual([]);
    expect(screen.queryByRole('heading', { name: 'Données mises de côté' })).not.toBeInTheDocument();
  });
});
