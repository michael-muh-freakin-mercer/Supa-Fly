import type { Destination } from '@/data/Destinations';
import type { CompleteProfile } from '@/validations/ProfileValidation';
import type { FlightOffer, HotelOffer } from './NuiteeConnect';
import type { AllInPrice } from './Pricing';
import { allInPrice } from './Pricing';
import type { PackageHotel } from './SitePackage';

// The latest the outbound may land, local time: 9 PM for night owls, 6 PM for everyone else.
const LANDS_BY = { night_owl: '21:00', other: '18:00' };

// The earliest the return may leave, local time, unless the traveler is an early bird.
const LEAVES_AFTER = '11:00';

// Hotels rated under this, out of 10, are dropped. A hotel with no rating yet stays.
const MIN_RATING = 7;

// "6 hours or more" means no limit.
const NO_LIMIT_HOURS = 6;

// Things to do by pace: activities, then evenings.
const THINGS_BY_PACE = { slow: [2, 1], balanced: [4, 2], packed: [6, 3] } as const;

type FlightRules = Pick<CompleteProfile, 'clock' | 'stops' | 'maxFlightHours' | 'redEyes'> & {
  checkin: string;
  checkout: string;
};

/**
 * Checks a round trip against the traveler: the outbound lands by 6 PM (9 PM for night owls), the return leaves after
 * 11 AM (any time for early birds), the stops and each leg's length are within their answers, and no leg lands on a
 * later day when they said no red-eyes.
 * @param offer - The round trip.
 * @param rules - The traveler's answers and the dates.
 * @returns Whether it fits.
 */
export const flightFits = (offer: FlightOffer, rules: FlightRules) => {
  const { outbound, inbound } = offer;

  if (!inbound) {
    return false;
  }

  const landsBy = rules.clock === 'night_owl' ? LANDS_BY.night_owl : LANDS_BY.other;
  const maxStops = rules.stops === 'nonstop' ? 0 : 1;
  const legs = [outbound, inbound];

  return (
    outbound.arriveAt.slice(0, 16) <= `${rules.checkin}T${landsBy}` &&
    (rules.clock === 'early_bird' ||
      inbound.departAt.slice(0, 16) >= `${rules.checkout}T${LEAVES_AFTER}`) &&
    legs.every((leg) => leg.stops <= maxStops) &&
    (rules.maxFlightHours >= NO_LIMIT_HOURS ||
      legs.every((leg) => leg.minutes <= rules.maxFlightHours * 60)) &&
    (rules.redEyes === 'yes' ||
      legs.every((leg) => leg.arriveAt.slice(0, 10) === leg.departAt.slice(0, 10)))
  );
};

/**
 * Checks a hotel against the traveler: rated 7.0 or better (or not rated yet), with at least their star floor.
 * @param offer - The hotel offer.
 * @param starFloor - The fewest stars.
 * @returns Whether it fits.
 */
export const hotelFits = (offer: Pick<HotelOffer, 'stars' | 'rating'>, starFloor: number) =>
  (offer.rating === undefined || offer.rating >= MIN_RATING) &&
  offer.stars !== undefined &&
  offer.stars >= starFloor;

/**
 * Picks the hotel for a package: the cheapest whose all-in total fits the budget, inside the traveler's nightly band
 * if one does. The pick goes first and the rest stay behind it, to fall back on at checkout.
 * @param options - The flight, the hotels cheapest first, the budget, the band in dollars, the nights and travelers.
 * @returns The hotels and the price, or the cheapest total found when none fits.
 */
export const chooseHotel = (options: {
  flight: FlightOffer;
  hotels: PackageHotel[];
  budgetCents: number;
  band: readonly [number, number | undefined];
  nights: number;
  adults: number;
}): { hotels: PackageHotel[]; price: AllInPrice } | { closestCents: number } => {
  const priced = options.hotels.map((hotel) => ({
    hotel,
    price: allInPrice({
      flightTotal: options.flight.total,
      hotelTotal: hotel.total,
      payAtHotel: hotel.payAtHotel,
      travelers: options.adults,
      currency: hotel.currency,
    }),
  }));
  const fits = priced.filter((entry) => entry.price.totalCents <= options.budgetCents);
  const [min, max] = options.band;
  const inBand = fits.find((entry) => {
    const nightly = entry.hotel.total / options.nights;

    return nightly >= min && (max === undefined || nightly <= max);
  });
  const chosen = inBand ?? fits[0];

  if (!chosen) {
    return { closestCents: Math.min(...priced.map((entry) => entry.price.totalCents)) };
  }

  return {
    hotels: [chosen.hotel, ...options.hotels.filter((hotel) => hotel !== chosen.hotel)],
    price: chosen.price,
  };
};

/**
 * Picks a place's things to do for the traveler's pace.
 * @param place - The place.
 * @param pace - The traveler's pace.
 * @returns The activities and the evenings.
 */
export const thingsToDo = (place: Destination, pace: CompleteProfile['pace']) => {
  const [acts, eves] = THINGS_BY_PACE[pace];

  return { acts: place.acts.slice(0, acts), eves: place.eves.slice(0, eves) };
};
