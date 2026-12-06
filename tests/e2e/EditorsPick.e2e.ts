import { expect, test } from '@playwright/test';

/**
 * Formats the date a number of days from today, as a date input takes it.
 * @param days - Days from today.
 * @returns The date as YYYY-MM-DD.
 */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// Prices the fixture pick (tests/fixtures/editors-picks.json) live in the Nuitee sandbox.
test.describe("Editors' picks", () => {
  test('prices the fixture pick for set dates', async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/picks/vegas-test-pick');

    await page.getByLabel('Leave on').fill(daysFromNow(30));
    await page.getByLabel('Come back on').fill(daysFromNow(33));
    await page.getByLabel('Flying from').selectOption('BNA');
    await page.getByText('Just me').click();
    await page.getByRole('button', { name: 'See the price' }).click();

    await expect(page).toHaveURL(/build=/u, { timeout: 120_000 });
    await expect(page.getByRole('heading', { name: 'Your price' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Book this trip' })).toBeVisible();
  });
});
