'use server';

import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { redirect } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import { confirmPrice, getPackage, holdFlight, holdHotel } from '@/libs/SiteBooking';
import { rememberTrip } from '@/libs/SiteCookies';
import { checkSiteKillSwitch, passesBotAndRateChecks } from '@/libs/SiteGuard';
import { readTravelerForm, travelerDetailsSchema } from '@/validations/TravelerValidation';

export type TravelerFormState = {
  error?: 'paused' | 'blocked' | 'invalid' | 'names' | 'unavailable' | 'gone';
  // Error keys by field name, such as `firstName_0`.
  fieldErrors?: Record<string, string>;
  // The trip, once its flight is held.
  reference?: string;
};

/**
 * Checks the gates and the traveler details for a package, then holds its flight. Gates run first: the kill switch,
 * then the bot check and rate limit.
 * @param target - The build and the package's place in it.
 * @param formData - The traveler form.
 * @returns The trip's reference once the flight is held, or why it isn't.
 */
export const submitTravelers = async (
  target: { buildId: string; index: number },
  formData: FormData,
): Promise<TravelerFormState> => {
  if (await checkSiteKillSwitch()) {
    return { error: 'paused' };
  }

  if (!(await passesBotAndRateChecks('hold'))) {
    return { error: 'blocked' };
  }

  const pkg = await getPackage(target.buildId, target.index);

  if (!pkg) {
    return { error: 'gone' };
  }

  const parsed = travelerDetailsSchema({
    travelers: pkg.adults,
    departureDate: pkg.checkin,
  }).safeParse(readTravelerForm(formData, pkg.adults));

  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(
      parsed.error.issues.map((issue) => {
        const [first, index, field] = issue.path;
        const name = first === 'travelers' ? `${String(field)}_${String(index)}` : String(first);

        return [name, issue.message];
      }),
    );

    return { error: 'invalid', fieldErrors };
  }

  const nuitee = getNuitee();

  if (!nuitee) {
    return { error: 'unavailable' };
  }

  const result = await holdFlight({ nuitee, ...target, traveler: parsed.data });

  if (result.outcome === 'held') {
    rememberTrip(await cookies(), result.reference);

    return { reference: result.reference };
  }

  return { error: result.outcome === 'gone' ? 'gone' : result.reason };
};

/**
 * Holds the hotel of a trip whose flight is held.
 * @param reference - The trip's reference.
 * @returns The hotel held and whether the traveler must confirm a change, or that none held.
 */
export const holdTripHotel = async (reference: string) => {
  const nuitee = getNuitee();

  return nuitee ? await holdHotel({ nuitee, reference }) : { outcome: 'none' as const };
};

/**
 * Accepts a held trip's new total or hotel, then opens the card forms.
 * @param reference - The trip's reference.
 */
export const acceptNewPrice = async (reference: string) => {
  await confirmPrice(reference);
  redirect({ href: `/checkout/${reference}`, locale: await getLocale() });
};
