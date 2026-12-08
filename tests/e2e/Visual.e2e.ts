import { expect, takeSnapshot, test } from '@chromatic-com/playwright';
import { loose, t } from './Copy';

test.describe('Visual testing', () => {
  test.describe('Static pages', () => {
    test('takes a screenshot of the home page', async ({ page }, testInfo) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', {
          name: loose(t('IndexPage.hero_title_1'), t('IndexPage.hero_title_2')),
        }),
      ).toBeVisible();

      await takeSnapshot(page, testInfo);
    });

    test('takes a screenshot of the about page', async ({ page }, testInfo) => {
      await page.goto('/about');

      await expect(page.getByRole('heading', { name: t('AboutPage.title') })).toBeVisible();

      await takeSnapshot(page, testInfo);
    });
  });
});
