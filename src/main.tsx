import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './routes';
import './index.css';

// Demande au navigateur de garder les données locales (les chronos de Johan
// vivent sur l'appareil) même quand l'espace manque. Sans effet visible s'il refuse.
void navigator.storage?.persist?.();

const container = document.getElementById('root');
if (!container) throw new Error('Élément #root introuvable dans index.html');

// Routage par hash : GitHub Pages ne sait pas renvoyer index.html sur une adresse inconnue.
createRoot(container).render(
  <StrictMode>
    <RouterProvider router={createHashRouter(routes)} />
  </StrictMode>,
);
