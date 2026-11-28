/**
 * Parcours du socle (lot 0), sur l'app construite et servie sous /johan-chrono/,
 * comme sur GitHub Pages.
 *
 * Ce que ce parcours protège :
 *  - la page d'accueil s'affiche sous la base /johan-chrono/ (scripts et
 *    styles trouvés) ;
 *  - le manifeste de la PWA est lié, au nom de « JG Chrono », avec scope et
 *    start_url sur la base : condition de l'installation sur l'iPhone ;
 *  - la page demande à ne pas être indexée.
 */
import { expect, test } from '@playwright/test';

test('l’accueil s’affiche sous /johan-chrono/', async ({ page }) => {
  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Mes chronos', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('JG Chrono');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('le manifeste de la PWA vise la base /johan-chrono/', async ({ page, request }) => {
  await page.goto('./');

  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(new URL(href!, page.url()).href)).json();

  expect(manifest).toMatchObject({
    name: 'JG Chrono',
    lang: 'fr',
    display: 'standalone',
    scope: '/johan-chrono/',
    start_url: '/johan-chrono/',
  });
});
