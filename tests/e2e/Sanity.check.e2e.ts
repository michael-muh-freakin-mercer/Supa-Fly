import { expect, test } from '@playwright/test';
import { loose, t } from './Copy';

// Checkly is a tool used to monitor deployed environments, such as production or preview environments.
// It runs end-to-end tests with the `.check.e2e.ts` extension after each deployment to ensure that the environment is up and running.
// With Checkly, you can monitor your production environment and run `*.check.e2e.ts` tests regularly at a frequency of your choice.
// If the tests fail, Checkly will notify you via email, Slack, or other channels of your choice.
// On the other hand, E2E tests ending with `*.e2e.ts` are only run before deployment.
// You can run them locally or on CI to ensure that the application is ready for deployment.

test.describe('Sanity', () => {
  test.describe('Static pages', () => {
    test('displays the home page with its trip builder', async ({ page }) => {
      await page.goto('/');

      await expect(
        page.getByRole('heading', {
          name: loose(t('IndexPage.hero_title_1'), t('IndexPage.hero_title_2')),
        }),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: t('IndexPage.hero_cta') })).toBeVisible();
    });

    test("opens the menu and goes to the editors' picks", async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: t('SiteTemplate.menu_button') }).click();
      await page.getByRole('link', { name: t('SiteTemplate.nav_picks') }).click();

      await expect(page).toHaveURL(/\/picks$/u);
      await expect(page.getByRole('link', { name: t('SiteTemplate.nav_picks') })).toBeHidden();
    });

    test('navigates to the about page from the footer', async ({ page }) => {
      await page.goto('/');

      await page
        .getByRole('contentinfo')
        .getByRole('link', { name: t('SiteTemplate.about_link') })
        .click();

      await expect(page).toHaveURL(/about$/u);
      await expect(page.getByRole('heading', { name: t('AboutPage.title') })).toBeVisible();
    });

    test('links the terms, privacy and support from every page', async ({ page }) => {
      await page.goto('/about');

      await expect(page.getByRole('link', { name: t('SiteTemplate.terms_link') })).toHaveAttribute(
        'href',
        'https://spintrip.fly/terms',
      );
      await expect(
        page.getByRole('link', { name: t('SiteTemplate.privacy_link') }),
      ).toHaveAttribute('href', 'https://spintrip.fly/privacy');
      await expect(
        page.getByRole('contentinfo').getByRole('link', { name: 'support@spintrip.fly' }),
      ).toBeVisible();
    });
  });
});
