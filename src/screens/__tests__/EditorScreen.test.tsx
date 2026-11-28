/**
 * L'éditeur de chrono (lot 2) : `#/chrono/nouveau` et `#/chrono/:id`.
 *
 * Ce que ces tests protègent :
 *  - la durée totale suit les réglages en direct (calculée par le moteur,
 *    préparation comprise) ;
 *  - changer de type montre les réglages du type ;
 *  - un chrono invalide (nom vide, travail de 0 s) ne s'enregistre pas et le
 *    problème est dit en clair ;
 *  - enregistrer un nouveau chrono l'ajoute en bas de la liste ; modifier un
 *    chrono le remplace à sa place ;
 *  - For Time sans plafond : « sans fin » ;
 *  - chrono inconnu : message, pas de plantage.
 *
 * Bibliothèque réelle sur le localStorage de jsdom (vidé avant chaque test).
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const total = () => screen.getByText(/Durée totale/);
const save = () => screen.getByRole('button', { name: 'Enregistrer' });

describe('Éditeur', () => {
  it('nouveau chrono : intervalles par défaut, durée totale affichée', () => {
    renderApp('/chrono/nouveau');

    expect(screen.getByRole('button', { name: 'Intervalles', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Intervalles');
    expect(total()).toHaveTextContent('Durée totale : 9:50');
  });

  it('la durée totale suit les compteurs et les sélecteurs', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.click(screen.getByRole('button', { name: 'Tours, plus' }));
    expect(screen.getByRole('status', { name: 'Tours' })).toHaveTextContent('11');
    expect(total()).toHaveTextContent('10:50');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Travail, minutes' }), '1');
    expect(total()).toHaveTextContent('21:50');
  });

  it('changer de type montre ses réglages', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.click(screen.getByRole('button', { name: 'Boxe' }));

    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Boxe');
    expect(screen.getByRole('combobox', { name: 'Round, minutes' })).toHaveValue('3');
    expect(screen.getByRole('status', { name: 'Rounds' })).toHaveTextContent('6');
    expect(total()).toHaveTextContent('23:10');
  });

  it('un nom tapé n’est pas écrasé au changement de type', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.clear(screen.getByRole('textbox', { name: 'Nom' }));
    await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Mon WOD');
    await user.click(screen.getByRole('button', { name: 'AMRAP' }));

    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Mon WOD');
  });

  it('nom vide : pas d’enregistrement, le problème est dit', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.clear(screen.getByRole('textbox', { name: 'Nom' }));

    expect(screen.getByText('Donne un nom à ton chrono (60 caractères au plus).')).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('travail de 0 s : pas d’enregistrement', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Travail, secondes' }), '0');

    expect(screen.getByText('Travail : au moins 1 s.')).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('enregistrer un nouveau chrono l’ajoute en bas de la liste', async () => {
    const { user, router } = renderApp('/chrono/nouveau');

    await user.click(screen.getByRole('button', { name: 'EMOM' }));
    await user.clear(screen.getByRole('textbox', { name: 'Nom' }));
    await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'EMOM 12’');
    await user.click(screen.getByRole('button', { name: 'Intervalles, plus' }));
    await user.click(screen.getByRole('button', { name: 'Intervalles, plus' }));
    await user.click(save());

    expect(router.state.location.pathname).toBe('/');
    const links = within(await screen.findByRole('list', { name: 'Chronos' })).getAllByRole('link');
    expect(links.at(-1)).toHaveTextContent('EMOM 12’EMOM · 12:10');
  });

  it('modifier un chrono le remplace à sa place', async () => {
    const { user } = renderApp('/chrono/builtin-tabata');

    expect(screen.getByRole('button', { name: 'Intervalles', pressed: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tours, moins' }));
    await user.click(save());

    const links = within(await screen.findByRole('list', { name: 'Chronos' })).getAllByRole('link');
    expect(links[0]).toHaveTextContent('Tabata 20/10 × 8Intervalles · 3:30');
  });

  it('For Time sans plafond : « sans fin »', async () => {
    const { user } = renderApp('/chrono/nouveau');

    await user.click(screen.getByRole('button', { name: 'For Time' }));
    await user.click(screen.getByRole('checkbox', { name: 'Plafond (time cap)' }));

    expect(total()).toHaveTextContent('Durée totale : sans fin');
    expect(save()).toBeEnabled();
  });

  it('chrono inconnu : message, pas de plantage', () => {
    renderApp('/chrono/disparu');

    expect(screen.getByText('Ce chrono n’existe plus.')).toBeInTheDocument();
  });
});
