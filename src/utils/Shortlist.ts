import type { Airport } from '@/data/Airports';
import type { Destination } from '@/data/Destinations';
import type { CompleteProfile } from '@/validations/ProfileValidation';
import { COMFORT_LEVELS } from '@/validations/ProfileValidation';
import { nightsBetween } from './SiteFormat';
import type { WhyItFits } from './SitePackage';

// Rough jet speed and time on the ground, for guessing a flight's length from the distance.
const MILES_PER_HOUR = 500;
const GROUND_HOURS = 0.5;

// A place this close to the traveler's airport is home, not a trip.
const HOME_MILES = 150;

// "6 hours or more" means no limit.
const NO_LIMIT_HOURS = 6;

const EARTH_RADIUS_MILES = 3959;

/**
 * Converts degrees to radians.
 * @param degrees - The angle in degrees.
 * @returns The angle in radians.
 */
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * What the shortlist needs to know: the traveler, the trip and the place pinned in the link, if any.
 */
export type ShortlistInput = {
  profile: CompleteProfile;
  origin: Airport;
  checkin: string;
  checkout: string;
  adults: number;
  budgetCents: number;
  pinned: string | undefined;
};

/**
 * Measures the great-circle distance between two points.
 * @param from - The first point.
 * @param to - The second point.
 * @returns The distance in miles.
 */
const milesBetween = (from: { lat: number; lon: number }, to: { lat: number; lon: number }) => {
  const dLat = radians(to.lat - from.lat);
  const dLon = radians(to.lon - from.lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(a));
};

/**
 * Guesses how long the flight to a place takes, from the distance.
 * @param origin - The traveler's airport.
 * @param place - The place.
 * @returns The hours, roughly, nonstop.
 */
export const estimateFlightHours = (origin: Airport, place: Destination) =>
  milesBetween(origin, place) / MILES_PER_HOUR + GROUND_HOURS;

/**
 * Prices a place roughly, from the catalog's fare and nightly rate: the least it could cost, before live prices.
 * @param place - The place.
 * @param input - The traveler and the trip.
 * @returns The rough floor, in cents.
 */
const roughFloorCents = (place: Destination, input: ShortlistInput) => {
  const nightly = Math.max(
    place.hotelRate[0],
    COMFORT_LEVELS[input.profile.comfort].nightlyDollars[0],
  );
  const nights = nightsBetween(input.checkin, input.checkout);

  return (place.fares[input.origin.region] * input.adults + nightly * nights) * 100;
};

/**
 * Finds why a place can't make the shortlist: it's on the skip list, it's home, the trip is too long or short for it,
 * the flight is too long, or even its rough floor is over the budget.
 * @param place - The place.
 * @param input - The traveler and the trip.
 * @returns The reason, or undefined when it stays.
 */
export const dropReason = (place: Destination, input: ShortlistInput) => {
  const { places, maxFlightHours } = input.profile;
  const nights = nightsBetween(input.checkin, input.checkout);

  if (places.never.includes(place.id) || places.beenLately.includes(place.id)) {
    return 'skipped';
  }

  if (place.airport === input.origin.code || milesBetween(input.origin, place) < HOME_MILES) {
    return 'home';
  }

  if (nights < place.nights[0] || nights > place.nights[2]) {
    return 'nights';
  }

  if (
    maxFlightHours < NO_LIMIT_HOURS &&
    estimateFlightHours(input.origin, place) > maxFlightHours
  ) {
    return 'flight';
  }

  return roughFloorCents(place, input) > input.budgetCents ? 'budget' : undefined;
};

/**
 * Finds what a place has that the traveler asked for.
 * @param place - The place.
 * @param input - The traveler and the trip.
 * @returns The must-haves and other interests it has, whether the trip falls in its best month, and whether the link
 * pinned it.
 */
export const whyItFits = (place: Destination, input: ShortlistInput): WhyItFits => {
  const { mustHaves, interests } = input.profile;

  return {
    mustHaves: mustHaves.filter((tag) => place.interests.includes(tag)),
    interests: interests.filter((tag) => !mustHaves.includes(tag) && place.interests.includes(tag)),
    bestMonth: place.bestMonths.includes(Number(input.checkin.slice(5, 7))),
    pinned: input.pinned === place.id,
  };
};

/**
 * Scores a place: 3 for each must-have it has, 1 for each other interest, 2 when the trip falls in its best month and
 * 1 when the link pinned it.
 * @param why - What the place has that the traveler asked for.
 * @returns The score.
 */
export const scorePlace = (why: WhyItFits) =>
  why.mustHaves.length * 3 + why.interests.length + (why.bestMonth ? 2 : 0) + (why.pinned ? 1 : 0);

/**
 * Builds the shortlist: every place that isn't dropped, best score first, then cheapest rough floor, then by id.
 * @param places - The catalog.
 * @param input - The traveler and the trip.
 * @returns The places with their scores, and the cheapest rough floor among places dropped for the budget alone.
 */
export const shortlist = (places: Destination[], input: ShortlistInput) => {
  const reasons = places.map((place) => ({
    place,
    reason: dropReason(place, input),
    floor: roughFloorCents(place, input),
  }));
  const kept = reasons
    .filter((entry) => entry.reason === undefined)
    .map(({ place, floor }) => {
      const why = whyItFits(place, input);

      return { place, why, score: scorePlace(why), floor };
    })
    .toSorted(
      (a, b) => b.score - a.score || a.floor - b.floor || a.place.id.localeCompare(b.place.id),
    );
  const budgetFloors = reasons
    .filter((entry) => entry.reason === 'budget')
    .map((entry) => entry.floor);

  return {
    places: kept,
    cheapestBudgetDrop: budgetFloors.length > 0 ? Math.min(...budgetFloors) : undefined,
  };
};

/**
 * Picks what the why-it-fits line quotes: must-haves first, then other interests, three at most.
 * @param why - What the place has that the traveler asked for.
 * @returns The tags to quote, and whether they're must-haves.
 */
export const whyQuote = (why: WhyItFits) =>
  why.mustHaves.length > 0
    ? { kind: 'must_haves' as const, tags: why.mustHaves.slice(0, 3) }
    : { kind: 'interests' as const, tags: why.interests.slice(0, 3) };
