import { expect, test } from '@playwright/test';
import { t } from './Copy';

/**
 * Formats the date a number of days from today, as a date input takes it.
 * @param days - Days from today.
 * @returns The date as YYYY-MM-DD.
 */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// The fixture picks (tests/fixtures/editors-picks.json): one priced live in the Nuitee sandbox, one we don't book.
test.describe("Editors' picks", () => {
  test('prices the fixture pick for set dates', async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/picks/vegas-test-pick');

    await page.getByLabel(t('PickPricingForm.checkin')).fill(daysFromNow(30));
    await page.getByLabel(t('PickPricingForm.checkout')).fill(daysFromNow(33));
    await page.getByLabel(t('PickPricingForm.origin')).selectOption('BNA');
    await page.getByText(t('PickPricingForm.adults_count', { count: 1 })).click();
    await page.getByRole('button', { name: t('PickPricingForm.submit') }).click();

    await expect(page).toHaveURL(/build=/u, { timeout: 120_000 });
    await expect(page.getByRole('heading', { name: t('PickPage.priced_title') })).toBeVisible();
    await expect(page.getByRole('link', { name: t('PickPage.book_cta') })).toBeVisible();
  });

  test('links a pick we do not book to its organizer', async ({ page }) => {
    await page.goto('/picks/rally-test-pick');

    await expect(
      page.getByRole('link', {
        name: t('PickPage.organizer_cta', { name: 'Rally Test Club' }),
      }),
    ).toHaveAttribute('href', 'https://example.com/rally');
    await expect(page.getByRole('button', { name: t('PickPricingForm.submit') })).toBeHidden();
  });
});
