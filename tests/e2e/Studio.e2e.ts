import { expect, test } from '@playwright/test';
import { t } from './Copy';

test.describe('Design tab', () => {
  test('sends a signed-out visitor to sign in without showing the studio', async ({ page }) => {
    await page.goto('/dashboard/design');

    await expect(page).toHaveURL(/\/sign-in/u);
    await expect(page.getByText(t('StudioPage.changes_title'))).toHaveCount(0);
    await expect(page.getByText(t('StudioPage.edit_title'))).toHaveCount(0);
  });
});
