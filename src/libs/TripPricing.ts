import type { FlightOffer, HotelOffer } from '@/utils/NuiteeConnect';
import type { AllInPrice } from '@/utils/Pricing';
import { allInPrice, FLIGHT_MARGIN_PERCENT, HOTEL_MARGIN_PERCENT } from '@/utils/Pricing';
import type { PackageHotel } from '@/utils/SitePackage';
import { logger } from './Logger';
import type { NuiteeClient } from './NuiteeConnect';

// Nuitée Air's code. In the sandbox it is the only airline that books (SpinTrip docs/DECISIONS.md, D-013).
const SANDBOX_AIRLINE = 'ND';

// A package keeps its hotel and up to five more from the same search, to fall back on at checkout.
const HOTELS_PER_PACKAGE = 6;

/**
 * Where a package's hotel is searched: named hotels, an AI search near a point, or every hotel near a point.
 */
export type HotelArea =
  | { hotelIds: string[] }
  | { aiSearch: string; latitude: number; longitude: number; radiusMeters: number }
  | { latitude: number; longitude: number; radiusMeters: number };

export type PricedTrip = {
  flight: FlightOffer;
  hotels: PackageHotel[];
  areaIndex: number;
  price: AllInPrice;
};

export type PricingInput = {
  nuitee: NuiteeClient;
  origin: string;
  destination: string;
  checkin: string;
  checkout: string;
  adults: number;
  sessionId: string;
  maxStops?: number;
  excludeOvernight?: boolean;
  acceptFlight?: (offer: FlightOffer) => boolean;
  // Tried in order: the first area with a hotel that passes `acceptHotel` wins.
  hotelAreas: HotelArea[];
  acceptHotel?: (offer: HotelOffer) => boolean;
};

/**
 * Keeps the fields of a hotel offer a package needs.
 * @param offer - The offer.
 * @returns The package's hotel.
 */
const toPackageHotel = (offer: HotelOffer): PackageHotel => ({
  hotelId: offer.hotelId,
  offerId: offer.offerId,
  name: offer.name,
  stars: offer.stars,
  rating: offer.rating,
  reviewCount: offer.reviewCount,
  photo: offer.photo,
  address: offer.address,
  total: offer.total,
  currency: offer.currency,
  payAtHotel: offer.payAtHotel,
  refundable: offer.refundable,
  cancelTimes: offer.cancelTimes,
  roomName: offer.roomName,
  board: offer.board,
});

/**
 * Finds the cheapest acceptable round trip. In the sandbox it only considers Nuitée Air when it flies the route.
 * @param input - The trip and the flight rules.
 * @returns The offer, or null when none fits or the search fails.
 */
const findFlight = async (input: PricingInput) => {
  try {
    const { offers } = await input.nuitee.searchFlights({
      origin: input.origin,
      destination: input.destination,
      departureDate: input.checkin,
      returnDate: input.checkout,
      adults: input.adults,
      maxStops: input.maxStops,
      excludeOvernight: input.excludeOvernight,
      marginPercent: FLIGHT_MARGIN_PERCENT,
      sessionId: input.sessionId,
    });
    // In the sandbox only Nuitée Air books: when it flies the route, nothing else is offered.
    const sandboxAir = offers.filter((offer) =>
      [...offer.outbound.flights, ...(offer.inbound?.flights ?? [])].every((flight) =>
        flight.startsWith(`${SANDBOX_AIRLINE} `),
      ),
    );
    const pool = input.nuitee.state === 'sandbox' && sandboxAir.length > 0 ? sandboxAir : offers;

    return pool.find((offer) => input.acceptFlight?.(offer) ?? true) ?? null;
  } catch (error) {
    logger.info('Flight search failed while pricing', { error: String(error) });

    return null;
  }
};

/**
 * Searches one hotel area: refundable rates only, at SpinTrip's hotel margin.
 * @param input - The trip and the hotel rules.
 * @param area - The area.
 * @returns The acceptable offers, cheapest first; none when the search fails.
 */
const searchArea = async (input: PricingInput, area: HotelArea) => {
  try {
    const { offers } = await input.nuitee.searchHotels({
      where: area,
      checkin: input.checkin,
      checkout: input.checkout,
      adults: input.adults,
      marginPercent: HOTEL_MARGIN_PERCENT,
      refundableOnly: true,
    });

    return offers.filter((offer) => input.acceptHotel?.(offer) ?? true);
  } catch (error) {
    logger.info('Hotel search failed while pricing', { error: String(error) });

    return [];
  }
};

/**
 * Finds the hotels for a package from the first area that has an acceptable one.
 * @param input - The trip and the hotel rules.
 * @returns The hotels, best first, and which area they came from; null when no area has one.
 */
const findHotels = async (input: PricingInput) => {
  for (const [areaIndex, area] of input.hotelAreas.entries()) {
    // Areas are fallbacks: the next is searched only when this one has nothing.
    // oxlint-disable-next-line no-await-in-loop
    const offers = await searchArea(input, area);

    if (offers.length > 0) {
      return { hotels: offers.slice(0, HOTELS_PER_PACKAGE).map(toPackageHotel), areaIndex };
    }
  }

  return null;
};

/**
 * Prices a trip live: the cheapest acceptable round trip and the cheapest acceptable hotel, with the hotels after it
 * to fall back on, and the all-in price.
 * @param input - The trip, the flight rules and the hotel areas and rules.
 * @returns The flight, the hotels, which hotel area answered and the price; or which leg found nothing.
 */
export const priceTrip = async (
  input: PricingInput,
): Promise<PricedTrip | { failed: 'flight' | 'hotel' }> => {
  const [flight, found] = await Promise.all([findFlight(input), findHotels(input)]);

  if (!flight) {
    return { failed: 'flight' };
  }

  const [hotel] = found?.hotels ?? [];

  if (!found || !hotel) {
    return { failed: 'hotel' };
  }

  return {
    flight,
    hotels: found.hotels,
    areaIndex: found.areaIndex,
    price: allInPrice({
      flightTotal: flight.total,
      hotelTotal: hotel.total,
      payAtHotel: hotel.payAtHotel,
      travelers: input.adults,
      currency: hotel.currency,
    }),
  };
};
