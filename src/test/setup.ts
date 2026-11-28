import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

// Chaque test part d'un appareil vierge : rien du stockage local ne passe au suivant
beforeEach(() => {
  globalThis.localStorage?.clear();
});

afterEach(() => {
  cleanup();
});
