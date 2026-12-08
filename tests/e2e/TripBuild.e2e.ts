import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { escapeRegExp, t } from './Copy';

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
  await page.getByRole('link', { name: t('StartPage.start_cta') }).click();
  await tap(page, t('Questionnaire.party_solo'), 'start/pace');
  await tap(page, t('Questionnaire.pace_balanced'), 'start/clock');
  await tap(page, t('Questionnaire.clock_early_bird'), 'start/comfort');
  await tap(
    page,
    new RegExp(`^${escapeRegExp(t('Questionnaire.comfort_easy'))}`, 'u'),
    'start/hotelStyle',
  );
  await tap(page, t('Questionnaire.hotelStyle_any'), 'start/interests');

  for (const tag of [
    'tag_food',
    'tag_live_music',
    'tag_nightlife',
    'tag_hiking',
    'tag_museums',
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop
    await page.getByLabel(t(`Questionnaire.${tag}`), { exact: true }).check();
  }

  await tap(page, t('Questionnaire.next'), 'start/mustHaves');
  await page.getByLabel(t('Questionnaire.tag_food'), { exact: true }).check();
  await tap(page, t('Questionnaire.next'), 'start/places');
  await tap(page, t('Questionnaire.next'), 'start/maxFlightHours');
  await tap(page, t('Questionnaire.maxFlightHours_6'), 'start/stops');
  await tap(page, t('Questionnaire.stops_one_stop'), 'start/redEyes');
  await tap(page, t('Questionnaire.redEyes_yes'), 'start/accessibility');
  await tap(page, t('Questionnaire.next'), 'trip/new');
};

// The whole first half of a booking, live in the Nuitee sandbox: questions, a build, one of its trips, the traveler's
// details and the hold, ending on the hotel's card form. Nothing is paid.
test.describe('Trips built for you', () => {
  test('builds trips from the questionnaire and holds one up to the hotel card form', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await answerQuestionnaire(page);

    await page.getByLabel(t('TripRequestForm.checkin')).fill(daysFromNow(30));
    await page.getByLabel(t('TripRequestForm.checkout')).fill(daysFromNow(33));
    await page.getByLabel(t('TripRequestForm.origin')).selectOption('BNA');
    await page.getByLabel(t('TripRequestForm.budget')).fill('3000');
    await page.getByRole('button', { name: t('TripRequestForm.submit') }).click();
    await expect(page.getByRole('link', { name: t('BuiltTripCard.cta') }).first()).toBeVisible({
      timeout: 120_000,
    });

    await page
      .getByRole('link', { name: t('BuiltTripCard.cta') })
      .first()
      .click();
    await page.getByLabel(t('TravelerForm.first_name')).fill('Avery');
    await page.getByLabel(t('TravelerForm.last_name')).fill('Lindqvist');
    await page.getByLabel(t('TravelerForm.birthday')).fill('1990-04-12');
    await page.getByLabel(t('TravelerForm.gender')).selectOption('F');
    await page.getByLabel(t('TravelerForm.email')).fill('sandbox@spintrip.fly');
    await page.getByLabel(t('TravelerForm.phone')).fill('615 555 0123');
    await page.getByLabel(t('TravelerForm.state')).selectOption('TN');
    await page.getByRole('button', { name: t('TravelerForm.submit') }).click();

    await expect(page).toHaveURL(/\/checkout\//u, { timeout: 120_000 });
    await expect(page.getByText(t('CheckoutPage.pay_hotel_line'))).toBeVisible();
    await expect(page.locator('iframe[title="Secure payment input frame"]').first()).toBeVisible({
      timeout: 60_000,
    });
  });
});
