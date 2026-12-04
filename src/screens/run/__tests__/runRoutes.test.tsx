/**
 * Les routes de course et la lecture du chrono à lancer.
 *
 * Ce que ces tests protègent :
 *  - `loadTimer(id)` rend le chrono enregistré (bibliothèque du lot 2), ou
 *    null s'il n'existe pas ;
 *  - `#/course/modele/:index` lance un modèle fourni, un index faux montre
 *    « Chrono introuvable » ;
 *  - le son de chaque signal du moteur, début de préparation muet ;
 *  - « Recommencer » avec un autre nombre de tours l'enregistre dans la
 *    bibliothèque (nom compris).
 */
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TIMERS } from '../../../domain';
import { soundForCue } from '../cueSound';
import { loadBuiltInTimer, loadTimer } from '../loadTimer';
import { runRoutes } from '../runRoutes';
import { renderApp } from '../../../test/renderApp';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(runRoutes, { initialEntries: [path] })} />);

describe('loadTimer', () => {
  it('rend le chrono enregistré de cet identifiant (modèles fournis à la première ouverture)', () => {
    expect(loadTimer('builtin-tabata')?.name).toBe('Tabata 20/10 × 8');
  });

  it('rend null pour un identifiant inconnu', () => {
    expect(loadTimer('inconnu')).toBeNull();
  });

  it('modèle par index : null hors bornes ou si ce n’est pas un nombre', () => {
    expect(loadBuiltInTimer('0')).toBe(BUILT_IN_TIMERS[0]);
    expect(loadBuiltInTimer('99')).toBeNull();
    expect(loadBuiltInTimer('1e0')).toBeNull();
  });
});

describe('routes de course', () => {
  it('#/course/:id ouvre le chrono, prêt à démarrer', () => {
    renderAt('/course/builtin-boxe-3-1');
    expect(screen.getByRole('heading', { name: 'Boxe 3’ / 1’ × 6' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeInTheDocument();
  });

  it('#/course/modele/:index ouvre le modèle fourni', () => {
    renderAt('/course/modele/3');
    expect(screen.getByRole('heading', { name: 'EMOM 10’' })).toBeInTheDocument();
  });

  it('un chrono absent : « Chrono introuvable » et un retour', () => {
    renderAt('/course/inconnu');
    expect(screen.getByRole('heading', { name: 'Chrono introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour' })).toBeInTheDocument();
  });

  it('#/course/modele liste les modèles fournis', () => {
    renderAt('/course/modele');
    expect(screen.getAllByRole('link')).toHaveLength(BUILT_IN_TIMERS.length);
  });
});

describe('soundForCue', () => {
  it('un son par signal ; début de travail aigu, repos plus doux, préparation muette', () => {
    expect(soundForCue({ type: 'countdown', atMs: 0, phaseIndex: 0, value: 3 })).toBe('countdown');
    expect(soundForCue({ type: 'endWarning', atMs: 0, phaseIndex: 0 })).toBe('warning');
    expect(soundForCue({ type: 'finish', atMs: 0 })).toBe('finish');
    expect(soundForCue({ type: 'phaseStart', atMs: 0, phaseIndex: 1, kind: 'work' })).toBe('phaseStart');
    expect(soundForCue({ type: 'phaseStart', atMs: 0, phaseIndex: 2, kind: 'rest' })).toBe('phaseRest');
    expect(soundForCue({ type: 'phaseStart', atMs: 0, phaseIndex: 2, kind: 'setRest' })).toBe('phaseRest');
    expect(soundForCue({ type: 'phaseStart', atMs: 0, phaseIndex: 2, kind: 'cooldown' })).toBe('phaseRest');
    expect(soundForCue({ type: 'phaseStart', atMs: 0, phaseIndex: 0, kind: 'prep' })).toBeNull();
  });
});

describe('recommencer avec un autre nombre de tours', () => {
  it('le chrono est enregistré avec ses nouveaux tours et son nouveau nom', async () => {
    const { user, router } = renderApp('/course/builtin-boxe-3-1');
    await user.click(screen.getByRole('button', { name: 'Démarrer' }));
    await user.click(screen.getByRole('button', { name: 'Arrêter' }));
    await user.click(screen.getByRole('button', { name: 'Oui, arrêter' }));
    await user.click(screen.getByRole('button', { name: 'Rounds, moins' }));
    await user.click(screen.getByRole('button', { name: 'Recommencer' }));
    expect(screen.getByText('Round 1/5')).toBeInTheDocument();

    await router.navigate('/');
    const list = await screen.findByRole('list', { name: 'Chronos' });
    expect(within(list).getAllByRole('link')[1]).toHaveTextContent('Boxe 3’ / 1’ × 5Boxe · 19:10');
  });
});
