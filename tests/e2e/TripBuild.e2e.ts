import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/**
 * Formats the date a number of days from today, as a date input takes it.
 * @param days - Days from today.
 * @returns The date as YYYY-MM-DD.
 */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Answers one tap question and waits for the next.
 * @param page - The page.
 * @param answer - The answer's button name.
 * @param next - The next question, as in its URL.
 */
const tap = async (page: Page, answer: string | RegExp, next: string) => {
  await page.getByRole('button', { name: answer, exact: typeof answer === 'string' }).click();
  await expect(page).toHaveURL(new RegExp(next, 'u'));
};

/**
 * Answers the questionnaire loosely, so a sandbox build finds something: one traveler, any flight length.
 * @param page - The page.
 */
const answerQuestionnaire = async (page: Page) => {
  await page.goto('/start');
  await page.getByRole('link', { name: "Let's go" }).click();
  await tap(page, 'Just me', 'start/pace');
  await tap(page, 'Some plans, lots of room.', 'start/clock');
  await tap(page, 'Early bird. First flight out? Fine.', 'start/comfort');
  await tap(page, /^Easy/u, 'start/hotelStyle');
  await tap(page, 'Clean bed, hot shower. Done.', 'start/interests');

  for (const tag of ['Food', 'Live music', 'Nightlife', 'Hiking', 'Museums']) {
    // oxlint-disable-next-line no-await-in-loop
    await page.getByLabel(tag, { exact: true }).check();
  }

  await tap(page, 'Next', 'start/mustHaves');
  await page.getByLabel('Food', { exact: true }).check();
  await tap(page, 'Next', 'start/places');
  await tap(page, 'Next', 'start/maxFlightHours');
  await tap(page, '6 hours or more', 'start/stops');
  await tap(page, "One stop's fine", 'start/redEyes');
  await tap(page, 'Fine by me', 'start/accessibility');
  await tap(page, 'Next', 'trip/new');
};

// The whole first half of a booking, live in the Nuitee sandbox: questions, a build, one of its trips, the traveler's
// details and the hold, ending on the hotel's card form. Nothing is paid.
test.describe('Trips built for you', () => {
  test('builds trips from the questionnaire and holds one up to the hotel card form', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await answerQuestionnaire(page);

    await page.getByLabel('Leave on').fill(daysFromNow(30));
    await page.getByLabel('Come back on').fill(daysFromNow(33));
    await page.getByLabel('Flying from').selectOption('BNA');
    await page.getByLabel('All-in budget').fill('3000');
    await page.getByRole('button', { name: 'Build my trips' }).click();
    await expect(page.getByRole('link', { name: 'See this trip' }).first()).toBeVisible({
      timeout: 120_000,
    });

    await page.getByRole('link', { name: 'See this trip' }).first().click();
    await page.getByLabel('First name').fill('Avery');
    await page.getByLabel('Last name').fill('Lindqvist');
    await page.getByLabel('Date of birth').fill('1990-04-12');
    await page.getByLabel('Gender, as on your ID').selectOption('F');
    await page.getByLabel('Email').fill('sandbox@spintrip.fly');
    await page.getByLabel('Mobile number').fill('615 555 0123');
    await page.getByLabel('State you live in').selectOption('TN');
    await page.getByRole('button', { name: 'Hold my trip' }).click();

    await expect(page).toHaveURL(/\/checkout\//u, { timeout: 120_000 });
    await expect(page.getByText('Card one of two: the hotel.')).toBeVisible();
    await expect(page.locator('iframe[title="Secure payment input frame"]').first()).toBeVisible({
      timeout: 60_000,
    });
  });
});
