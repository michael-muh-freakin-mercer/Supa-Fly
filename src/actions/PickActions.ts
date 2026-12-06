'use server';

import { getLocale } from 'next-intl/server';
import { findAirport } from '@/data/Airports';
import { findEditorsPick } from '@/data/EditorsPicks';
import { redirect } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import { pricePick } from '@/libs/PickPricing';
import { passesBotAndRateChecks } from '@/libs/SiteGuard';
import { createBuild, findCachedBuild, finishBuild } from '@/libs/TripBuild';
import { nightsBetween } from '@/utils/SiteFormat';
import type { TripRequest } from '@/utils/SitePackage';
import { isBookablePick, pickPricingSchema } from '@/validations/EditorsPickValidation';

export type PickPricingState = {
  error?: 'blocked' | 'invalid' | 'unavailable';
  // Error keys by field name.
  fieldErrors?: Record<string, string>;
};

/**
 * Checks the dates and airport against the pick: the trip starts tomorrow at the earliest, lasts as long as the pick
 * allows, and leaves from an airport we know that isn't the pick's own.
 * @param request - The parsed form.
 * @param options - The pick's airport and nights range, and today.
 * @returns Error keys by field name; empty when the request fits.
 */
const checkAgainstPick = (
  request: { checkin: string; checkout: string; origin: string },
  options: { airport: string; nights: [number, number, number]; today: string },
) => {
  const nights = nightsBetween(request.checkin, request.checkout);

  return {
    ...(request.checkin <= options.today ? { checkin: 'past_date' } : {}),
    ...(nights < options.nights[0] || nights > options.nights[2]
      ? { checkout: 'nights_range' }
      : {}),
    ...(!findAirport(request.origin) || request.origin === options.airport
      ? { origin: 'required' }
      : {}),
  };
};

/**
 * Prices an editors' pick live for the traveler's dates, airport and party, then shows the price. The same request
 * within 15 minutes shows the price already found.
 * @param slug - The pick.
 * @param _previous - The form's last state.
 * @param formData - The pricing form.
 * @returns Why it wasn't priced; on success it redirects instead.
 */
export const pricePickAction = async (
  slug: string,
  _previous: PickPricingState,
  formData: FormData,
): Promise<PickPricingState> => {
  const pick = findEditorsPick(slug);
  const nuitee = getNuitee();

  if (!pick || !isBookablePick(pick) || !nuitee) {
    return { error: 'unavailable' };
  }

  if (!(await passesBotAndRateChecks('build'))) {
    return { error: 'blocked' };
  }

  const parsed = pickPricingSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return {
      error: 'invalid',
      fieldErrors: Object.fromEntries(
        parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
      ),
    };
  }

  const fieldErrors = checkAgainstPick(parsed.data, {
    airport: pick.place.airport,
    nights: pick.nights,
    today: new Date().toISOString().slice(0, 10),
  });

  if (Object.keys(fieldErrors).length > 0) {
    return { error: 'invalid', fieldErrors };
  }

  const request: TripRequest = {
    ...parsed.data,
    budgetCents: undefined,
    occasion: undefined,
    pinned: undefined,
    pick: slug,
  };
  const cacheKey = [
    'pick',
    slug,
    request.checkin,
    request.checkout,
    request.origin,
    request.adults,
    nuitee.state,
  ].join(':');
  const cached = await findCachedBuild(cacheKey);
  const buildId =
    cached?.id ?? (await createBuild({ kind: 'pick', cacheKey, profileId: undefined, request }));

  if (!cached) {
    const priced = await pricePick({ nuitee, pick, request, sessionId: buildId });
    await finishBuild(
      buildId,
      'failed' in priced
        ? { packages: [], nothingFits: 'dates' }
        : { packages: [priced], nothingFits: undefined },
    );
  }

  redirect({
    href: { pathname: `/picks/${slug}`, query: { build: buildId } },
    locale: await getLocale(),
  });

  return {};
};
