/**
 * L'accueil provisoire du lot 0 : la preuve que l'app démarre et que le
 * routage par hash mène à l'accueil.
 *
 * Ce que ces tests protègent :
 *  - le titre « JG Chrono » sur l'accueil ;
 *  - une adresse inconnue ramène à l'accueil (GitHub Pages ne connaît que
 *    index.html, tout passe par le hash).
 *
 * Remplacé par l'écran « Mes chronos » au lot 2.
 */
import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { routes } from '../../routes';

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

describe('Accueil', () => {
  it('affiche le titre « JG Chrono »', () => {
    renderAt('/');

    expect(screen.getByRole('heading', { name: 'JG Chrono', level: 1 })).toBeInTheDocument();
  });

  it('une adresse inconnue ramène à l’accueil', async () => {
    renderAt('/nulle-part');

    expect(await screen.findByRole('heading', { name: 'JG Chrono', level: 1 })).toBeInTheDocument();
  });
});
