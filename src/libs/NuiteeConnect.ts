import { setTimeout as sleep } from 'node:timers/promises';
import type * as z from 'zod';
import {
  BOOKING_NOT_FOUND,
  flightBookingLookupSchema,
  flightBookingSchema,
  flightCancellationQuoteSchema,
  flightCancellationSchema,
  flightPrebookSchema,
  flightVerifySchema,
  hotelBookingListSchema,
  hotelBookingSchema,
  hotelCancellationSchema,
  hotelDetailsSchema,
  hotelPrebookSchema,
  NO_AVAILABILITY,
  NuiteeError,
  parseFlightOffers,
  parseHotelOffers,
  pickNuiteeKey,
  placesSchema,
  rateLimitDelayMs,
  readNuiteeError,
  toVerifiedFlight,
} from '@/utils/NuiteeConnect';
import { Env } from './Env';
import { logger } from './Logger';

const API_HOST = 'https://api.liteapi.travel/v3.0';
const BOOK_HOST = 'https://book.liteapi.travel/v3.0';

// Searches often take 6 to 15 seconds; prebook and book 5 to 10.
const SEARCH_TIMEOUT_MS = 30_000;
const BOOKING_TIMEOUT_MS = 90_000;

// A 429 means Nuitee refused the request without acting on it, so retrying is safe, even for a booking.
const RATE_LIMIT_RETRIES = 3;

// The admin's bookings charge the card saved on the Nuitee account (SpinTrip docs/DECISIONS.md, D-001). The public
// site's travelers pay each leg through Nuitee's Payment SDK, and the booking then names that payment's transaction
// (D-007).
const ACCOUNT_CARD = { method: 'ACC_CREDIT_CARD' };

/**
 * The payment a booking is made with: the account card, or a Payment SDK transaction the traveler already paid.
 * @param transactionId - The SDK transaction, when there is one.
 * @returns The `payment` field of a booking body.
 */
const paymentFor = (transactionId: string | undefined) =>
  transactionId ? { method: 'TRANSACTION_ID', transactionId } : ACCOUNT_CARD;

type Traveler = { firstName: string; lastName: string; email: string };

/**
 * Where a hotel search looks: near an airport, near a point, the hotels an AI search picks near a point, or named
 * hotels.
 */
type HotelSearchArea =
  | { iataCode: string }
  | { latitude: number; longitude: number; radiusMeters: number }
  | { aiSearch: string; latitude: number; longitude: number; radiusMeters: number }
  | { hotelIds: string[] };

/**
 * Turns a search area into the fields of a hotel rates body.
 * @param where - The area.
 * @returns The body fields.
 */
const hotelSearchFields = (where: HotelSearchArea) => {
  if ('iataCode' in where) {
    return { iataCode: where.iataCode };
  }

  if ('hotelIds' in where) {
    return { hotelIds: where.hotelIds };
  }

  return {
    ...('aiSearch' in where ? { aiSearch: where.aiSearch } : {}),
    latitude: where.latitude,
    longitude: where.longitude,
    radius: where.radiusMeters,
  };
};

/**
 * Validates a response against what the hub relies on.
 * @param schema - The expected shape.
 * @param options - The parsed body and the endpoint, for the error.
 * @returns The parsed value.
 * @throws {NuiteeError} When the response doesn't match.
 */
const parseResponse = <T extends z.ZodType>(
  schema: T,
  options: { body: unknown; endpoint: string },
): z.output<T> => {
  const parsed = schema.safeParse(options.body);

  if (!parsed.success) {
    logger.error('Nuitee Connect sent an unexpected response', {
      endpoint: options.endpoint,
      issues: parsed.error.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    });

    throw new NuiteeError({
      status: 200,
      code: 'unexpected_response',
      endpoint: options.endpoint,
      message: 'the response did not have the expected shape',
    });
  }

  return parsed.data;
};

/**
 * Creates a Nuitee Connect client for one key. Server only: the key must never reach the browser, and Nuitee
 * refuses browser calls anyway.
 * @param config - The environment and its key.
 * @returns The flight and hotel calls.
 */
const createNuiteeClient = (config: { state: 'live' | 'sandbox'; apiKey: string }) => {
  /**
   * Calls Nuitee Connect and logs the endpoint, status and time, never the key or the body.
   * A timeout is an error whose outcome is unknown: on a booking, look the booking up before trying again.
   * Rate-limited calls (HTTP 429) wait for the limit to reset and go again, up to three times.
   * @param options - The method, host, path, body, timeout and, on a retry, the attempt number.
   * @returns The HTTP status and the parsed body.
   * @throws {NuiteeError} When Nuitee reports an error, or the call times out.
   */
  const call = async (options: {
    method: 'GET' | 'POST' | 'PUT';
    host: string;
    path: string;
    body?: unknown;
    timeoutMs: number;
    attempt?: number;
  }): Promise<{ status: number; body: unknown }> => {
    const attempt = options.attempt ?? 0;
    const endpoint = `${options.method} ${options.path}`;
    const started = performance.now();
    let response: Response;

    // Caught only to log the timeout and say what it means; every other error is thrown as is.
    try {
      response = await fetch(`${options.host}${options.path}`, {
        method: options.method,
        headers: {
          'X-API-Key': config.apiKey,
          accept: 'application/json',
          ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.timeoutMs),
        cache: 'no-store',
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        logger.error('Nuitee Connect call timed out', {
          endpoint,
          mode: config.state,
          ms: options.timeoutMs,
        });

        throw new NuiteeError({
          status: 0,
          code: 'timeout',
          endpoint,
          message: `no answer in ${options.timeoutMs / 1000} s; the outcome is unknown`,
        });
      }

      throw error;
    }

    if (response.status === 429 && attempt < RATE_LIMIT_RETRIES) {
      const waitMs = rateLimitDelayMs({
        resetHeader: response.headers.get('x-ratelimit-reset'),
        retryAfterHeader: response.headers.get('retry-after'),
        attempt,
        now: Date.now(),
      });

      logger.warn('Nuitee Connect rate limit, waiting', {
        endpoint,
        mode: config.state,
        waitMs,
        attempt,
      });
      await sleep(waitMs);

      return await call({ ...options, attempt: attempt + 1 });
    }

    const text = await response.text();
    const body: unknown = text ? JSON.parse(text) : {};
    const error = readNuiteeError({ status: response.status, body, endpoint });

    logger.info('Nuitee Connect call', {
      endpoint,
      mode: config.state,
      status: response.status,
      ms: Math.round(performance.now() - started),
      code: error?.code,
    });

    if (error) {
      throw error;
    }

    return { status: response.status, body };
  };

  return {
    state: config.state,

    /**
     * Searches round-trip or one-way economy fares.
     * @param input - Airports (IATA), dates (YYYY-MM-DD), adults, filters, the margin added to every fare in percent,
     *   and a session id that groups one journey's calls at Nuitee.
     * @returns The offers, cheapest first.
     */
    searchFlights: async (input: {
      origin: string;
      destination: string;
      departureDate: string;
      returnDate?: string;
      adults: number;
      currency?: string;
      maxStops?: number;
      excludeOvernight?: boolean;
      marginPercent?: number;
      sessionId?: string;
    }) => {
      const { body } = await call({
        method: 'POST',
        host: API_HOST,
        path: '/flights/rates',
        timeoutMs: SEARCH_TIMEOUT_MS,
        body: {
          legs: [
            {
              origin: input.origin,
              destination: input.destination,
              date: input.departureDate,
              direction: 'OUTBOUND',
            },
            ...(input.returnDate
              ? [
                  {
                    origin: input.destination,
                    destination: input.origin,
                    date: input.returnDate,
                    direction: 'INBOUND',
                  },
                ]
              : []),
          ],
          adults: input.adults,
          currency: input.currency ?? 'USD',
          country: 'US',
          cabinClass: 'ECONOMY',
          margin: { rateSearch: input.marginPercent ?? 0 },
          sort: { sortBy: 'price', sortOrder: 'asc' },
          filters: {
            showCheapestOfferOnly: true,
            ...(input.maxStops === undefined ? {} : { maxStops: input.maxStops }),
            ...(input.excludeOvernight ? { excludeOvernight: true } : {}),
          },
          ...(input.sessionId ? { sessionId: input.sessionId } : {}),
        },
      });

      return parseFlightOffers(body);
    },

    /**
     * Re-prices one offer before prebooking it. The offer stays valid until `expiresAt`, about 20 minutes.
     * @param offerId - The offer from the search.
     * @returns The offer as it stands now: price, legs and fare terms.
     */
    verifyFlight: async (offerId: string) => {
      const { body } = await call({
        method: 'POST',
        host: API_HOST,
        path: '/flights/verify',
        timeoutMs: SEARCH_TIMEOUT_MS,
        body: { offerId },
      });

      const journey = parseResponse(flightVerifySchema, { body, endpoint: 'POST /flights/verify' });
      const offer = toVerifiedFlight(offerId, journey);

      if (!offer) {
        throw new NuiteeError({
          status: 200,
          code: 'unexpected_response',
          endpoint: 'POST /flights/verify',
          message: 'the verified journey has no outbound leg',
        });
      }

      return offer;
    },

    /**
     * Holds an offer for the passengers. Costs nothing; nothing is ticketed until the booking.
     * Nuitee rejects placeholder names such as "Test".
     * @param input - The offer, the contact, one entry per passenger (adults only for now), whether the traveler pays
     *   through the Payment SDK, and the journey's session id.
     * @returns The prebook, with its price, the payment types it accepts, the airline PNR and, with the SDK, the
     *   transaction and its secret. Save those at once: Nuitee can't return them later.
     */
    prebookFlight: async (input: {
      offerId: string;
      contact: Traveler & { phoneCountryCode: string; phoneNumber: string };
      passengers: {
        firstName: string;
        lastName: string;
        birthday: string;
        gender: 'F' | 'M';
        nationality: string;
      }[];
      usePaymentSdk?: boolean;
      sessionId?: string;
    }) => {
      const { body } = await call({
        method: 'POST',
        host: API_HOST,
        path: '/flights/prebooks',
        timeoutMs: BOOKING_TIMEOUT_MS,
        body: {
          offerId: input.offerId,
          usePaymentSdk: input.usePaymentSdk ?? false,
          travelPurpose: 'LEISURE',
          contact: input.contact,
          // Passenger type 0 is an adult; 1 is a child (SpinTrip docs/DECISIONS.md, D-009).
          passengers: input.passengers.map((passenger) => ({ passengerType: 0, ...passenger })),
          ...(input.sessionId ? { sessionId: input.sessionId } : {}),
        },
      });

      return parseResponse(flightPrebookSchema, { body, endpoint: 'POST /flights/prebooks' });
    },

    /**
     * Books and tickets a prebooked flight, on the account card or on the traveler's Payment SDK transaction. Never
     * call it twice for one prebook: on a timeout, look the booking up by PNR before doing anything else.
     * @param prebookId - The prebook to book.
     * @param options - The SDK transaction the traveler paid, if any, and the journey's session id.
     * @returns The booking, with the airline record locators.
     */
    bookFlight: async (
      prebookId: string,
      options?: { transactionId?: string; sessionId?: string },
    ) => {
      const { body } = await call({
        method: 'POST',
        host: API_HOST,
        path: '/flights/bookings',
        timeoutMs: BOOKING_TIMEOUT_MS,
        body: {
          prebookId,
          payment: paymentFor(options?.transactionId),
          ...(options?.sessionId ? { sessionId: options.sessionId } : {}),
        },
      });

      return parseResponse(flightBookingSchema, { body, endpoint: 'POST /flights/bookings' });
    },

    /**
     * Reads one flight booking.
     * @param bookingId - The booking.
     * @returns The booking, with the airline record locators.
     */
    getFlightBooking: async (bookingId: string) => {
      const path = `/flights/bookings/${encodeURIComponent(bookingId)}`;
      const { body } = await call({
        method: 'GET',
        host: API_HOST,
        path,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(flightBookingSchema, { body, endpoint: `GET ${path}` });
    },

    /**
     * Finds the flight bookings made under one airline PNR. The PNR comes with the prebook, so a booking whose call
     * timed out can be found before anything else is tried.
     * @param input - The airline PNR and a passenger's last name.
     * @returns The bookings; none when Nuitee has no booking under that PNR.
     */
    findFlightBookings: async (input: { airlinePnr: string; lastName: string }) => {
      const path = `/flights/bookings?airlinePnr=${encodeURIComponent(input.airlinePnr)}&lastName=${encodeURIComponent(input.lastName)}`;

      try {
        const { body } = await call({
          method: 'GET',
          host: API_HOST,
          path,
          timeoutMs: SEARCH_TIMEOUT_MS,
        });

        return parseResponse(flightBookingLookupSchema, {
          body,
          endpoint: 'GET /flights/bookings',
        });
      } catch (error) {
        if (error instanceof NuiteeError && error.code === BOOKING_NOT_FOUND) {
          return [];
        }

        throw error;
      }
    },

    /**
     * Asks what cancelling a flight would refund. Changes nothing.
     * @param bookingId - The booking.
     * @returns One quote per option Nuitee offers.
     */
    quoteFlightCancellation: async (bookingId: string) => {
      const path = `/flights/bookings/${encodeURIComponent(bookingId)}/cancellations`;
      const { body } = await call({
        method: 'GET',
        host: API_HOST,
        path,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(flightCancellationQuoteSchema, { body, endpoint: `GET ${path}` });
    },

    /**
     * Cancels a flight. Quote it first: a non-refundable fare can cost most of its price.
     * @param bookingId - The booking.
     * @returns The status, fee and refund. `pending` is true while the airline confirms (HTTP 202).
     */
    cancelFlight: async (bookingId: string) => {
      const path = `/flights/bookings/${encodeURIComponent(bookingId)}/cancellations`;
      const { status, body } = await call({
        method: 'POST',
        host: API_HOST,
        path,
        timeoutMs: BOOKING_TIMEOUT_MS,
      });

      return {
        ...parseResponse(flightCancellationSchema, { body, endpoint: `POST ${path}` }),
        pending: status === 202,
      };
    },

    /**
     * Searches hotels with live rates, one offer per hotel. Search with the margin you will sell at: rates searched
     * below it refuse to prebook.
     * @param input - Where (an airport, a point and radius, an AI search near a point, or named hotels), dates, adults
     *   and the margin in percent.
     * @returns The offers, cheapest first. A search with no rooms returns none instead of failing.
     */
    searchHotels: async (input: {
      where: HotelSearchArea;
      checkin: string;
      checkout: string;
      adults: number;
      currency?: string;
      guestNationality?: string;
      marginPercent: number;
      refundableOnly?: boolean;
    }) => {
      const where = hotelSearchFields(input.where);

      try {
        const { body } = await call({
          method: 'POST',
          host: API_HOST,
          path: '/hotels/rates',
          timeoutMs: SEARCH_TIMEOUT_MS,
          body: {
            ...where,
            occupancies: [{ adults: input.adults }],
            currency: input.currency ?? 'USD',
            guestNationality: input.guestNationality ?? 'US',
            checkin: input.checkin,
            checkout: input.checkout,
            margin: input.marginPercent,
            maxRatesPerHotel: 1,
            roomMapping: true,
            includeHotelData: true,
            refundableRatesOnly: input.refundableOnly ?? false,
            timeout: 12,
          },
        });

        return parseHotelOffers(body);
      } catch (error) {
        // Nuitee answers a search with no rooms as an error; to the hub it's an empty result.
        if (error instanceof NuiteeError && error.code === NO_AVAILABILITY) {
          return { offers: [], skipped: 0 };
        }

        throw error;
      }
    },

    /**
     * Holds a hotel offer. Costs nothing, and often fails when the room sold out: try the next hotel.
     * @param offerId - The offer from the search.
     * @param options - Whether the traveler pays through the Payment SDK.
     * @returns The prebook, with its price and cancellation terms and, with the SDK, the transaction and its secret.
     *   Save those at once: Nuitee can't return them later.
     */
    prebookHotel: async (offerId: string, options?: { usePaymentSdk?: boolean }) => {
      const { body } = await call({
        method: 'POST',
        host: BOOK_HOST,
        path: '/rates/prebook',
        timeoutMs: BOOKING_TIMEOUT_MS,
        body: { offerId, usePaymentSdk: options?.usePaymentSdk ?? false },
      });

      return parseResponse(hotelPrebookSchema, { body, endpoint: 'POST /rates/prebook' });
    },

    /**
     * Finds places by name, for autocomplete.
     * @param textQuery - What the traveler typed.
     * @returns The places, with the ids hotel searches take.
     */
    searchPlaces: async (textQuery: string) => {
      const { body } = await call({
        method: 'GET',
        host: API_HOST,
        path: `/data/places?textQuery=${encodeURIComponent(textQuery)}`,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(placesSchema, { body, endpoint: 'GET /data/places' });
    },

    /**
     * Reads a hotel's details: name, address, check-in times, photos, facilities, and its description and important
     * information as HTML.
     * @param hotelId - The hotel, as the prebook names it.
     * @returns The hotel.
     */
    getHotel: async (hotelId: string) => {
      const path = `/data/hotel?hotelId=${encodeURIComponent(hotelId)}`;
      const { body } = await call({
        method: 'GET',
        host: API_HOST,
        path,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(hotelDetailsSchema, { body, endpoint: 'GET /data/hotel' });
    },

    /**
     * Books a prebooked hotel, on the account card or on the traveler's Payment SDK transaction. `clientReference` is
     * the hub's own id for the booking: on a timeout, find the booking by it before trying again.
     * @param input - The prebook, the reference, the holder, one guest per room and the SDK transaction, if any.
     * @returns The booking, with the hotel's confirmation code.
     */
    bookHotel: async (input: {
      prebookId: string;
      clientReference: string;
      holder: Traveler;
      guests: Traveler[];
      transactionId?: string;
    }) => {
      const { body } = await call({
        method: 'POST',
        host: BOOK_HOST,
        path: '/rates/book',
        timeoutMs: BOOKING_TIMEOUT_MS,
        body: {
          prebookId: input.prebookId,
          clientReference: input.clientReference,
          holder: input.holder,
          guests: input.guests.map((guest, index) => ({ occupancyNumber: index + 1, ...guest })),
          payment: paymentFor(input.transactionId),
        },
      });

      return parseResponse(hotelBookingSchema, { body, endpoint: 'POST /rates/book' });
    },

    /**
     * Reads one hotel booking.
     * @param bookingId - The booking.
     * @returns The booking.
     */
    getHotelBooking: async (bookingId: string) => {
      const path = `/bookings/${encodeURIComponent(bookingId)}`;
      const { body } = await call({
        method: 'GET',
        host: BOOK_HOST,
        path,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(hotelBookingSchema, { body, endpoint: `GET ${path}` });
    },

    /**
     * Finds the hotel bookings made with one client reference.
     * @param clientReference - The reference sent at booking.
     * @returns The bookings.
     */
    findHotelBookings: async (clientReference: string) => {
      const path = `/bookings?clientReference=${encodeURIComponent(clientReference)}`;
      const { body } = await call({
        method: 'GET',
        host: BOOK_HOST,
        path,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });

      return parseResponse(hotelBookingListSchema, { body, endpoint: 'GET /bookings' });
    },

    /**
     * Cancels a hotel booking. Refundable rates cancel free before their deadline.
     * @param bookingId - The booking.
     * @returns The status, fee and refund.
     */
    cancelHotel: async (bookingId: string) => {
      const path = `/bookings/${encodeURIComponent(bookingId)}`;
      const { body } = await call({
        method: 'PUT',
        host: BOOK_HOST,
        path,
        timeoutMs: BOOKING_TIMEOUT_MS,
      });

      return parseResponse(hotelCancellationSchema, { body, endpoint: `PUT ${path}` });
    },
  };
};

export type NuiteeClient = ReturnType<typeof createNuiteeClient>;

/**
 * Reads which Nuitee Connect environment the hub is set up for.
 * @returns The setup, with the key when there is one.
 */
export const getNuiteeSetup = () =>
  pickNuiteeKey({
    live: Env.LITEAPI_LIVE,
    prodKey: Env.LITEAPI_PROD_KEY,
    sandboxKey: Env.LITEAPI_SANDBOX_KEY,
  });

/**
 * Creates the hub's Nuitee Connect client from its environment variables.
 * @returns The client, or null when Nuitee isn't set up.
 */
export const getNuitee = () => {
  const setup = getNuiteeSetup();

  return setup.state === 'live' || setup.state === 'sandbox' ? createNuiteeClient(setup) : null;
};
