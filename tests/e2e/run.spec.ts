/**
 * Parcours de l'écran de course (lot 3b), sur l'app construite et servie
 * sous /johan-chrono/.
 *
 * Ce que ce parcours protège :
 *  - un tap sur le Tabata ouvre ses réglages ; « Démarrer » en bas lance la
 *    course aussitôt, qui décompte la préparation ;
 *  - pause (temps figé) puis reprise ;
 *  - phase suivante : le travail commence ;
 *  - arrêt avec confirmation, puis résumé et retour à « Mes chronos ».
 */
import { expect, test } from '@playwright/test';

test('Tabata : démarrer, pause, phase suivante, arrêter', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: /^Tabata 20\/10 × 8/ }).click();
  await expect(page.getByRole('textbox', { name: 'Nom' })).toHaveValue('Tabata 20/10 × 8');
  await page.getByRole('button', { name: 'Démarrer' }).click();

  const label = page.getByTestId('phase-label');
  const clock = page.getByRole('timer');
  await expect(label).toHaveText('PRÉPA');
  await expect(clock).toHaveText('0:09', { timeout: 3_000 });

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('EN PAUSE')).toBeVisible();
  const frozen = await clock.textContent();
  await page.waitForTimeout(1_500);
  await expect(clock).toHaveText(frozen ?? '');
  await page.getByRole('button', { name: 'Reprendre' }).click();
  await expect(page.getByText('EN PAUSE')).toBeHidden();

  await page.getByRole('button', { name: 'Suivante' }).click();
  await expect(label).toHaveText('TRAVAIL');
  await expect(page.getByText('Tour 1/8')).toBeVisible();

  await page.getByRole('button', { name: 'Arrêter' }).click();
  await page.getByRole('button', { name: 'Oui, arrêter' }).click();
  await expect(page.getByRole('heading', { name: 'Arrêté' })).toBeVisible();

  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes chronos', level: 1 })).toBeVisible();
});
