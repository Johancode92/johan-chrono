import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Tests du domaine et de l'interface (jsdom). Les parcours Playwright
// (tests/e2e) ont leur propre config.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Module virtuel du plugin PWA, absent hors build : remplacé par un bouchon inerte
      'virtual:pwa-register/react': fileURLToPath(new URL('./src/test/pwaRegisterStub.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
