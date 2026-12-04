import { setTimeout as sleep } from 'node:timers/promises';
import type { Airport } from '@/data/Airports';
import { DESTINATIONS } from '@/data/Destinations';
import type { Destination } from '@/data/Destinations';
import type { ShortlistInput } from '@/utils/Shortlist';
import { shortlist } from '@/utils/Shortlist';
import { nightsBetween } from '@/utils/SiteFormat';
import type { BuildResult, SitePackage, TripRequest, WhyItFits } from '@/utils/SitePackage';
import { chooseHotel, flightFits, hotelFits, thingsToDo } from '@/utils/TripFit';
import type { CompleteProfile } from '@/validations/ProfileValidation';
import { COMFORT_LEVELS } from '@/validations/ProfileValidation';
import type { NuiteeClient } from './NuiteeConnect';
import { finishBuild, updateBuildProgress } from './TripBuild';
import type { HotelArea } from './TripPricing';
import { priceTrip } from './TripPricing';

// A build stops pricing after a minute and returns what it found.
const BUILD_CAP_MS = 60_000;

// The best six places are priced, three at a time, until three trips fit.
const PRICED_PLACES = 6;
const BATCH_SIZE = 3;
const MAX_PACKAGES = 3;

// Hotels are searched near the place's center first, then wider when nothing is close: national parks need the room,
// cities don't.
const NEAR_METERS = 8000;
const WIDE_METERS = 25_000;

// The AI hotel search's phrase for each hotel style and each room need. Sent to Nuitee, never shown.
const STYLE_PHRASES: Record<CompleteProfile['hotelStyle'], string> = {
  boutique: 'small independent boutique hotel',
  big_name: 'hotel from a well-known brand',
  design: 'design-led hotel with a strong look',
  any: 'well-reviewed hotel',
};

const NEED_PHRASES: Record<CompleteProfile['accessibility'][number], string> = {
  step_free: 'a step-free entrance',
  roll_in_shower: 'a roll-in shower',
  elevator: 'an elevator to the room',
  visual_alarms: 'visual fire alarms',
};

type PlaceResult =
  | { kind: 'package'; pkg: SitePackage }
  | { kind: 'over'; closestCents: number }
  | { kind: 'none' };

type BuildContext = {
  nuitee: NuiteeClient;
  buildId: string;
  request: TripRequest;
  profile: CompleteProfile;
  origin: Airport;
};

/**
 * Lists where a place's hotel is searched: an AI search for the traveler's hotel style and room needs near the
 * center, then wider. Without room needs, any hotel near the center comes before the wider AI search.
 * @param place - The place.
 * @param profile - The traveler.
 * @returns The areas, in order.
 */
const hotelAreas = (place: Destination, profile: CompleteProfile): HotelArea[] => {
  const needs = profile.accessibility.map((need) => NEED_PHRASES[need]);
  const style = STYLE_PHRASES[profile.hotelStyle];
  const aiSearch = needs.length > 0 ? `${style} with ${needs.join(', ')}` : style;
  const near = { latitude: place.lat, longitude: place.lon, radiusMeters: NEAR_METERS };
  const wide = { ...near, radiusMeters: WIDE_METERS };

  // A room need can't be dropped for a hotel that might not have it.
  return needs.length > 0
    ? [
        { aiSearch, ...near },
        { aiSearch, ...wide },
      ]
    : [{ aiSearch, ...near }, near, { aiSearch, ...wide }];
};

/**
 * Prices one shortlisted place live and checks it against the traveler.
 * @param context - The client, the build, the request, the traveler and their airport.
 * @param entry - The place and why it fits.
 * @returns The package, the cheapest total when nothing fits the budget, or nothing.
 */
const pricePlace = async (
  context: BuildContext,
  entry: { place: Destination; why: WhyItFits },
): Promise<PlaceResult> => {
  const { request, profile } = context;
  const { place } = entry;
  const nights = nightsBetween(request.checkin, request.checkout);
  const comfort = COMFORT_LEVELS[profile.comfort];
  const priced = await priceTrip({
    nuitee: context.nuitee,
    origin: request.origin,
    destination: place.airport,
    checkin: request.checkin,
    checkout: request.checkout,
    adults: request.adults,
    sessionId: context.buildId,
    maxStops: profile.stops === 'nonstop' ? 0 : 1,
    excludeOvernight: profile.redEyes === 'no',
    acceptFlight: (offer) =>
      flightFits(offer, { ...profile, checkin: request.checkin, checkout: request.checkout }),
    hotelAreas: hotelAreas(place, profile),
    acceptHotel: (offer) => hotelFits(offer, comfort.starFloor),
  });

  if ('failed' in priced) {
    return { kind: 'none' };
  }

  const chosen = chooseHotel({
    flight: priced.flight,
    hotels: priced.hotels,
    budgetCents: request.budgetCents ?? 0,
    band: comfort.nightlyDollars,
    nights,
    adults: request.adults,
  });

  if ('closestCents' in chosen) {
    return { kind: 'over', closestCents: chosen.closestCents };
  }

  return {
    kind: 'package',
    pkg: {
      place: {
        id: place.id,
        city: place.city,
        region: place.region,
        airport: place.airport,
        lat: place.lat,
        lon: place.lon,
        timeZone: place.timeZone,
        photo: place.photo.src,
        photoCredit: place.photo.credit,
      },
      origin: request.origin,
      checkin: request.checkin,
      checkout: request.checkout,
      nights,
      adults: request.adults,
      flight: priced.flight,
      sessionId: context.buildId,
      hotels: chosen.hotels,
      ...thingsToDo(place, profile.pace),
      dayIdeas: [],
      price: chosen.price,
      why: entry.why,
      pick: undefined,
    },
  };
};

/**
 * Waits for work until a deadline.
 * @param work - The work.
 * @param deadline - When to stop waiting, in epoch milliseconds.
 * @returns The work's result, or null when the deadline came first.
 */
const beforeDeadline = async <T>(work: Promise<T>, deadline: number) => {
  const timer = new AbortController();
  const result = await Promise.race([
    work,
    // Aborted once the work wins, which rejects the sleep; nothing waits on it by then.
    sleep(Math.max(0, deadline - Date.now()), null, { signal: timer.signal }).catch(() => null),
  ]);
  timer.abort();

  return result;
};

/**
 * Says what a build found: up to three trips, or why none fit.
 * @param found - The packages, the cheapest totals over the budget, how many places were shortlisted and the
 * cheapest rough floor among places dropped for the budget alone.
 * @returns The build's result.
 */
const buildResult = (found: {
  packages: SitePackage[];
  closest: number[];
  shortlisted: number;
  cheapestBudgetDrop: number | undefined;
}): BuildResult => {
  if (found.packages.length > 0) {
    return { packages: found.packages.slice(0, MAX_PACKAGES), nothingFits: undefined };
  }

  if (found.closest.length > 0) {
    return { packages: [], nothingFits: 'budget', closestCents: Math.min(...found.closest) };
  }

  if (found.shortlisted > 0) {
    return { packages: [], nothingFits: 'dates' };
  }

  return found.cheapestBudgetDrop === undefined
    ? { packages: [], nothingFits: 'nothing' }
    : { packages: [], nothingFits: 'budget', suggestedCents: found.cheapestBudgetDrop };
};

/**
 * Builds up to three trips for a traveler: shortlists the catalog, then prices the best six places live, three at a
 * time, until three fit. Records each step for the waiting board and stops after a minute.
 * @param context - The client, the build, the request, the traveler and their airport.
 */
export const runBuild = async (context: BuildContext) => {
  const deadline = Date.now() + BUILD_CAP_MS;
  const input: ShortlistInput = {
    profile: context.profile,
    origin: context.origin,
    checkin: context.request.checkin,
    checkout: context.request.checkout,
    adults: context.request.adults,
    budgetCents: context.request.budgetCents ?? 0,
    pinned: context.request.pinned,
  };
  const { places, cheapestBudgetDrop } = shortlist(DESTINATIONS, input);
  const top = places.slice(0, PRICED_PLACES);
  const packages: SitePackage[] = [];
  const closest: number[] = [];
  const priced: string[] = [];

  for (let start = 0; start < top.length && packages.length < MAX_PACKAGES; start += BATCH_SIZE) {
    const batch = top.slice(start, start + BATCH_SIZE);
    // Batches run one after another, so the board shows each and three good trips stop the search.
    // oxlint-disable-next-line no-await-in-loop
    await updateBuildProgress(context.buildId, {
      pricing: batch.map((entry) => entry.place.id),
      priced: [...priced],
    });
    // oxlint-disable-next-line no-await-in-loop
    const results = await beforeDeadline(
      Promise.all(batch.map(async (entry) => await pricePlace(context, entry))),
      deadline,
    );

    if (!results) {
      break;
    }

    for (const result of results) {
      if (result.kind === 'package') {
        packages.push(result.pkg);
      }

      if (result.kind === 'over') {
        closest.push(result.closestCents);
      }
    }

    priced.push(...batch.map((entry) => entry.place.id));
  }

  await finishBuild(
    context.buildId,
    buildResult({ packages, closest, shortlisted: places.length, cheapestBudgetDrop }),
  );
};
