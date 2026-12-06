import { nightsBetween } from '@/utils/SiteFormat';
import type { SitePackage, TripRequest } from '@/utils/SitePackage';
import type { BookablePick } from '@/validations/EditorsPickValidation';
import type { NuiteeClient } from './NuiteeConnect';
import type { HotelArea } from './TripPricing';
import { priceTrip } from './TripPricing';

// Hotels are searched within this distance of the pick's area.
const PICK_RADIUS_METERS = 8000;

/**
 * Lists where a pick's hotel is searched: the pick's own hotel by id when it has one, then an AI search near the
 * pick's area.
 * @param pick - The pick.
 * @returns The areas, in order.
 */
const pickHotelAreas = (pick: BookablePick): HotelArea[] => [
  ...(pick.hotel.hotelId ? [{ hotelIds: [pick.hotel.hotelId] }] : []),
  {
    aiSearch: pick.hotel.aiSearch,
    latitude: pick.hotel.area.lat,
    longitude: pick.hotel.area.lon,
    radiusMeters: PICK_RADIUS_METERS,
  },
];

/**
 * Prices an editors' pick live for set dates: the round trip from the traveler's airport and the pick's hotel, or a
 * hotel near it when that one is full.
 * @param options - The client, the pick, the request and the session id.
 * @returns The package, or which leg found nothing.
 */
export const pricePick = async (options: {
  nuitee: NuiteeClient;
  pick: BookablePick;
  request: TripRequest;
  sessionId: string;
}): Promise<SitePackage | { failed: 'flight' | 'hotel' }> => {
  const { pick, request } = options;
  const priced = await priceTrip({
    nuitee: options.nuitee,
    origin: request.origin,
    destination: pick.place.airport,
    checkin: request.checkin,
    checkout: request.checkout,
    adults: request.adults,
    sessionId: options.sessionId,
    hotelAreas: pickHotelAreas(pick),
  });

  if ('failed' in priced) {
    return priced;
  }

  return {
    place: {
      id: pick.slug,
      city: pick.place.city,
      region: pick.place.region,
      airport: pick.place.airport,
      lat: pick.place.lat,
      lon: pick.place.lon,
      timeZone: pick.place.timeZone,
      photo: pick.photo.src,
      photoCredit: pick.photo.credit,
    },
    origin: request.origin,
    checkin: request.checkin,
    checkout: request.checkout,
    nights: nightsBetween(request.checkin, request.checkout),
    adults: request.adults,
    flight: priced.flight,
    sessionId: options.sessionId,
    hotels: priced.hotels,
    acts: [],
    eves: [],
    dayIdeas: pick.dayIdeas,
    price: priced.price,
    why: undefined,
    pick: {
      slug: pick.slug,
      title: pick.title,
      // The pick named its hotel, but the price came from the search near it.
      hotelFull: pick.hotel.hotelId !== undefined && priced.areaIndex > 0,
    },
  };
};
