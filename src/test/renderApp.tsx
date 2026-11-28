import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../routes';
import { createLibraryStore } from '../services/library';
import { LibraryContext } from '../services/useLibrary';

let ids = 0;

/** L'app entière à une adresse, avec une bibliothèque neuve lue dans le localStorage de jsdom. */
export function renderApp(path = '/') {
  const store = createLibraryStore({
    storage: localStorage,
    newId: () => `nouveau-${++ids}`,
    now: () => new Date('2026-11-28T10:00:00.000Z'),
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  render(
    <LibraryContext value={store}>
      <RouterProvider router={router} />
    </LibraryContext>,
  );
  return { store, router, user };
}
