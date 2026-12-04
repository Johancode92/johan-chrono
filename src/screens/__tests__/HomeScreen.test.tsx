/**
 * L'accueil « Mes chronos » (lot 2) : la liste, les réglages d'un tap et le
 * menu par chrono.
 *
 * Ce que ces tests protègent :
 *  - première ouverture : les 7 modèles, avec type et durée totale ;
 *  - un tap ouvre les réglages du chrono (`#/chrono/:id`), avec « Démarrer »
 *    en bas pour lancer après un ajustement (demande de Johan, 04/12/2026) ;
 *  - menu : « Démarrer » lance la course tout de suite, sans passer par les
 *    réglages ; dupliquer ajoute la copie ; supprimer demande confirmation
 *    (Annuler ne supprime rien) ;
 *  - stockage abîmé : un bandeau le signale ; liste vide : « Remettre les modèles » ;
 *  - une adresse inconnue ramène à l'accueil (tout passe par le hash).
 *
 * Bibliothèque réelle sur le localStorage de jsdom (vidé avant chaque test).
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { serializeTimerFile } from '../../domain';
import { STORAGE_KEYS } from '../../services/storage';
import { renderApp } from '../../test/renderApp';

const names = () =>
  within(screen.getByRole('list', { name: 'Chronos' }))
    .getAllByRole('link')
    .map((link) => link.querySelector('span')?.textContent);

describe('Mes chronos', () => {
  it('première ouverture : les 7 modèles, avec type et durée totale', () => {
    renderApp();

    expect(screen.getByRole('heading', { name: 'Mes chronos', level: 1 })).toBeInTheDocument();
    expect(names()).toEqual([
      'Tabata 20/10 × 8',
      'Boxe 3’ / 1’ × 6',
      'Boxe 2’ / 1’ × 8',
      'EMOM 10’',
      'AMRAP 12’',
      'For Time plafond 15’',
      'Intervalles 40/20 × 10',
    ]);
    expect(screen.getByRole('link', { name: /Boxe 3’ \/ 1’ × 6/ })).toHaveTextContent('Boxe · 23:10');
  });

  it('un tap ouvre les réglages du chrono, « Démarrer » en bas', async () => {
    const { user, router } = renderApp();

    await user.click(screen.getByRole('link', { name: /EMOM 10’/ }));

    expect(router.state.location.pathname).toBe('/chrono/builtin-emom-10');
    expect(await screen.findByRole('textbox', { name: 'Nom' })).toHaveValue('EMOM 10’');
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeInTheDocument();
  });

  it('menu : « Démarrer » lance la course tout de suite', async () => {
    const { user, router } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Options de EMOM 10’' }));
    await user.click(screen.getByRole('button', { name: 'Démarrer' }));

    expect(router.state.location.pathname).toBe('/course/builtin-emom-10');
    expect(await screen.findByTestId('phase-label')).toHaveTextContent('PRÉPA');
  });

  it('supprimer demande confirmation ; Annuler ne supprime rien', async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Options de AMRAP 12’' }));
    await user.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(screen.getByRole('dialog', { name: 'Supprimer « AMRAP 12’ » ?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(names()).toContain('AMRAP 12’');

    await user.click(screen.getByRole('button', { name: 'Options de AMRAP 12’' }));
    await user.click(screen.getByRole('button', { name: 'Supprimer' }));
    await user.click(screen.getByRole('button', { name: 'Supprimer' }));

    expect(names()).not.toContain('AMRAP 12’');
    expect(localStorage.getItem(STORAGE_KEYS.timers)).not.toContain('builtin-amrap-12');
  });

  it('dupliquer place la copie sous l’original', async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Options de EMOM 10’' }));
    await user.click(screen.getByRole('button', { name: 'Dupliquer' }));

    expect(names().slice(3, 5)).toEqual(['EMOM 10’', 'EMOM 10’ (copie)']);
  });

  it('« Nouveau chrono » ouvre l’éditeur vide', async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Nouveau chrono' }));

    expect(await screen.findByRole('heading', { name: 'Nouveau chrono' })).toBeInTheDocument();
  });

  it('stockage abîmé : l’accueil s’ouvre et le signale', () => {
    localStorage.setItem(STORAGE_KEYS.timers, '{ abîmé');

    renderApp();

    expect(screen.getByText(/Des données abîmées ont été mises de côté/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remettre les modèles' })).toBeInTheDocument();
  });

  it('liste vide : « Remettre les modèles » les recrée', async () => {
    localStorage.setItem(STORAGE_KEYS.timers, serializeTimerFile([]));
    const { user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Remettre les modèles' }));

    expect(names()).toHaveLength(7);
  });

  it('une adresse inconnue ramène à l’accueil', async () => {
    renderApp('/nulle-part');

    expect(await screen.findByRole('heading', { name: 'Mes chronos', level: 1 })).toBeInTheDocument();
  });
});
