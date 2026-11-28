/**
 * Parcours de la bibliothèque (lot 2), sur l'app construite, format iPhone :
 * créer un chrono, le modifier, le supprimer, et le retrouver après un
 * rechargement (stockage local).
 *
 * Ce que ce parcours protège :
 *  - les 7 modèles à la première ouverture ;
 *  - l'éditeur enregistre, et la liste montre type et durée totale ;
 *  - une modification est gardée après rechargement ;
 *  - la suppression passe par une confirmation.
 */
import { expect, test } from '@playwright/test';

test('créer, modifier puis supprimer un chrono', async ({ page }) => {
  await page.goto('./');
  const list = page.getByRole('list', { name: 'Chronos' });
  await expect(list.getByRole('link')).toHaveCount(7);

  // Créer
  await page.getByRole('button', { name: 'Nouveau chrono' }).click();
  await page.getByRole('button', { name: 'Boxe' }).click();
  await page.getByRole('textbox', { name: 'Nom' }).fill('Boxe du mardi');
  await page.getByRole('button', { name: 'Rounds, moins' }).click();
  await expect(page.getByText(/Durée totale/)).toContainText('19:10');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  const mine = list.getByRole('link', { name: /Boxe du mardi/ });
  await expect(mine).toContainText('Boxe · 19:10');

  // Modifier, puis recharger
  await page.getByRole('button', { name: 'Options de Boxe du mardi' }).click();
  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.getByRole('combobox', { name: 'Round, minutes' }).selectOption('2');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.reload();
  await expect(mine).toContainText('Boxe · 14:10');

  // Supprimer, avec confirmation
  await page.getByRole('button', { name: 'Options de Boxe du mardi' }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('dialog', { name: 'Supprimer « Boxe du mardi » ?' })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(mine).toHaveCount(0);
  await page.reload();
  await expect(list.getByRole('link')).toHaveCount(7);
});
