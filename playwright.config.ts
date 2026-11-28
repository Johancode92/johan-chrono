import { defineConfig, devices } from '@playwright/test';

// Parcours de bout en bout sur l'app construite (npm run build), servie par
// vite preview sous sa base /johan-chrono/, comme sur GitHub Pages.
export default defineConfig({
  testDir: 'tests/e2e',
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/johan-chrono/',
    trace: 'retain-on-failure',
  },
  projects: [
    // Format iPhone, rendu par Chromium : la mise en page, pas le moteur WebKit
    { name: 'iphone', use: { ...devices['iPhone 15'], browserName: 'chromium' } },
  ],
  webServer: {
    command: 'npx vite build --logLevel warn && npx vite preview',
    url: 'http://localhost:4173/johan-chrono/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
