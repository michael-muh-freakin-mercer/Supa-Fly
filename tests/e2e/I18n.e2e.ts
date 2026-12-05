import { expect, test } from '@playwright/test';

test.describe('I18n', () => {
  test.describe('Language switching', () => {
    test('switches the home page to French with the footer dropdown', async ({ page }) => {
      await page.goto('/');

      await expect(page.locator('html')).toHaveAttribute('lang', 'en');

      await page.getByLabel('Change language').selectOption('fr');

      await expect(page).toHaveURL(/\/fr$/u);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    });

    test('switches the sign-in page to French by URL', async ({ page }) => {
      await page.goto('/sign-in');

      await expect(page.getByText('Email address')).toBeVisible();

      await page.goto('/fr/sign-in');

      await expect(page.getByText('Adresse e-mail')).toBeVisible();
    });
  });
});
