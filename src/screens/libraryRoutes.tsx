import type { RouteObject } from 'react-router';
import { EditorScreen } from './EditorScreen';
import { SettingsScreen } from './SettingsScreen';

/**
 * Routes de la bibliothèque (lot 2), rangées à part pour garder `routes.tsx`
 * simple. L'écran de course (`course/:id`) est dans `run/runRoutes.tsx`.
 */
export const libraryRoutes: RouteObject[] = [
  { path: 'chrono/nouveau', element: <EditorScreen /> },
  { path: 'chrono/:id', element: <EditorScreen /> },
  { path: 'reglages', element: <SettingsScreen /> },
];
