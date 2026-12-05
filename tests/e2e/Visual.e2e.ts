import { expect, takeSnapshot, test } from '@chromatic-com/playwright';

test.describe('Visual testing', () => {
  test.describe('Static pages', () => {
    test('takes a screenshot of the home page', async ({ page }, testInfo) => {
      await page.goto('/');

      await expect(page.getByRole('heading', { name: 'Pick a trip. Pack a bag.' })).toBeVisible();

      await takeSnapshot(page, testInfo);
    });

    test('takes a screenshot of the about page', async ({ page }, testInfo) => {
      await page.goto('/about');

      await expect(page.getByRole('heading', { name: 'SpinTrip kills “someday.”' })).toBeVisible();

      await takeSnapshot(page, testInfo);
    });
  });
});
