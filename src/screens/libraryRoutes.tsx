import type { RouteObject } from 'react-router';
import { EditorScreen } from './EditorScreen';
import { RunPlaceholderScreen } from './RunPlaceholderScreen';
import { SettingsScreen } from './SettingsScreen';

/**
 * Routes de la bibliothèque (lot 2), rangées à part pour garder `routes.tsx`
 * simple à fusionner. `course/:id` est provisoire : le lot 3b y branche
 * l'écran de course.
 */
export const libraryRoutes: RouteObject[] = [
  { path: 'chrono/nouveau', element: <EditorScreen /> },
  { path: 'chrono/:id', element: <EditorScreen /> },
  { path: 'reglages', element: <SettingsScreen /> },
  { path: 'course/:id', element: <RunPlaceholderScreen /> },
];
