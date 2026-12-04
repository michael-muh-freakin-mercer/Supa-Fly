import { expect, test } from '@playwright/test';

const STICKER = 'Spin: press and hold for one and a half seconds';

test.describe('Spin the globe', () => {
  test('spins when Space is held on the sticker and offers the place', async ({ page }) => {
    await page.goto('/spin');

    await page.getByRole('button', { name: STICKER }).focus();
    await page.keyboard.down('Space');
    await expect(page.getByText('Spinning…')).toBeVisible();
    await page.keyboard.up('Space');

    await expect(page.getByRole('link', { name: 'Make it mine' })).toHaveAttribute(
      'href',
      /\/trip\/new\?place=[a-z-]+$/u,
    );
  });

  test('cancels the spin when Space is let go early', async ({ page }) => {
    await page.goto('/spin');

    await page.getByRole('button', { name: STICKER }).focus();
    await page.keyboard.down('Space');
    await expect(page.getByText('Keep holding.')).toBeVisible();
    await page.keyboard.up('Space');

    await expect(page.getByText(/It takes 1\.5\.$/u)).toBeVisible();
    await expect(page.getByText('Spinning…')).toBeHidden();
  });

  test.describe('with reduced motion', () => {
    test('lands at once from the plain Spin button', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/spin');

      await page.getByRole('button', { name: 'Spin', exact: true }).click();

      await expect(page.getByRole('link', { name: 'Make it mine' })).toBeVisible({ timeout: 1000 });
    });
  });
});
