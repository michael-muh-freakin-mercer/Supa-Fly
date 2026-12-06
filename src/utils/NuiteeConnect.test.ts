import { describe, expect, it } from 'vitest';
import {
  pickHotelPhoto,
  flightBookingSchema,
  flightCancellationQuoteSchema,
  hotelCancellationSchema,
  NuiteeError,
  parseFlightOffers,
  parseHotelOffers,
  hotelCancelTerms,
  pickNuiteeKey,
  readFareTerms,
  rateLimitDelayMs,
  readNuiteeError,
} from './NuiteeConnect';

/**
 * Builds a flight segment shaped like the ones Nuitee's sandbox returns.
 * @param options - Airports, direction, departure and flight number.
 * @returns The segment.
 */
const segment = (options: {
  from: string;
  to: string;
  direction: string;
  departAt: string;
  number: string;
}) => ({
  originCode: options.from,
  destinationCode: options.to,
  departureTime: options.departAt,
  arrivalTime: options.departAt.replace(/T\d\d/u, 'T23'),
  direction: options.direction,
  duration: { minutes: 120 },
  carrier: { marketingCode: 'NU', marketingName: 'Nuitée Air' },
  flight: { marketingNumber: options.number },
});

/**
 * Builds a flight offer shaped like the ones Nuitee's sandbox returns.
 * @param offerId - The offer id.
 * @param total - The display total in USD.
 * @returns The offer.
 */
const flightOffer = (offerId: string, total: number) => ({
  offerId,
  expiration: '2026-12-03T12:13:30.096Z',
  pricing: { display: { total, currency: 'USD', base: total - 80, taxes: 80, fees: 0 } },
  terms: { refundable: false, changeable: true },
  fare: { family: 'Basic Fare' },
  baggage: { hasCarryOnBag: false, hasCheckedBag: true },
});

const roundTrip = {
  segments: [
    segment({
      from: 'BNA',
      to: 'DFW',
      direction: 'OUTBOUND',
      departAt: '2026-12-24T08:00:00',
      number: '10',
    }),
    segment({
      from: 'DFW',
      to: 'LAS',
      direction: 'OUTBOUND',
      departAt: '2026-12-24T12:00:00',
      number: '11',
    }),
    segment({
      from: 'LAS',
      to: 'BNA',
      direction: 'INBOUND',
      departAt: '2026-12-27T09:00:00',
      number: '12',
    }),
  ],
  offers: [flightOffer('offer-b', 410.4)],
};

const nonstop = {
  segments: [
    segment({
      from: 'BNA',
      to: 'LAS',
      direction: 'OUTBOUND',
      departAt: '2026-12-24T07:00:00',
      number: '20',
    }),
    segment({
      from: 'LAS',
      to: 'BNA',
      direction: 'INBOUND',
      departAt: '2026-12-27T07:00:00',
      number: '21',
    }),
  ],
  offers: [flightOffer('offer-a', 320.42)],
};

/**
 * Builds one hotel's rates shaped like the ones Nuitee's sandbox returns.
 * @param options - The hotel, offer, total, refundable tag and whether taxes are included.
 * @returns The hotel's rates.
 */
const hotelRates = (options: {
  hotelId: string;
  offerId: string;
  total: number;
  refundableTag: string;
  taxesIncluded: boolean;
}) => ({
  hotelId: options.hotelId,
  roomTypes: [
    {
      offerId: options.offerId,
      offerRetailRate: { amount: options.total, currency: 'USD' },
      suggestedSellingPrice: { amount: options.total + 2, currency: 'USD', source: '' },
      rates: [
        {
          name: 'Select 1 King',
          boardName: 'Room Only',
          commission: [{ amount: 2.69, currency: 'USD' }],
          retailRate: {
            total: [{ amount: options.total, currency: 'USD' }],
            taxesAndFees: [
              { included: true, description: 'TAX', amount: 3.16, currency: 'USD' },
              ...(options.taxesIncluded
                ? []
                : [{ included: false, description: 'Resort fee', amount: 49.95, currency: 'USD' }]),
            ],
          },
          cancellationPolicies: {
            refundableTag: options.refundableTag,
            cancelPolicyInfos: [{ cancelTime: '2026-12-19 20:00:00', amount: options.total }],
          },
        },
      ],
    },
  ],
});

describe('NuiteeConnect', () => {
  describe(pickNuiteeKey, () => {
    it('uses the sandbox key without the live switch', () => {
      expect(pickNuiteeKey({ prodKey: 'prod_1', sandboxKey: 'sand_1' })).toStrictEqual({
        state: 'sandbox',
        apiKey: 'sand_1',
      });
    });

    it('uses the production key with the live switch on', () => {
      expect(pickNuiteeKey({ live: '1', prodKey: 'prod_1', sandboxKey: 'sand_1' })).toStrictEqual({
        state: 'live',
        apiKey: 'prod_1',
      });
    });

    it('refuses to fall back to the sandbox when live has no production key', () => {
      expect(pickNuiteeKey({ live: '1', sandboxKey: 'sand_1' })).toStrictEqual({
        state: 'live_key_missing',
      });
    });

    it('reports off without any key', () => {
      expect(pickNuiteeKey({})).toStrictEqual({ state: 'off' });
    });
  });

  describe(readNuiteeError, () => {
    it('reads an error Nuitee sends with HTTP 200', () => {
      const error = readNuiteeError({
        status: 200,
        body: { error: { code: 2001, description: '', message: 'no availability found' } },
        endpoint: 'POST /hotels/rates',
      });

      expect(error).toBeInstanceOf(NuiteeError);
      expect(error?.code).toBe(2001);
      expect(error?.message).toBe('POST /hotels/rates: no availability found');
    });

    it('returns null for a successful response', () => {
      expect(
        readNuiteeError({ status: 200, body: { data: [] }, endpoint: 'POST /flights/rates' }),
      ).toBeNull();
    });

    it('reports a failed status without an error body', () => {
      const error = readNuiteeError({ status: 502, body: {}, endpoint: 'POST /rates/book' });

      expect(error?.status).toBe(502);
      expect(error?.message).toBe('POST /rates/book: HTTP 502');
    });
  });

  describe(rateLimitDelayMs, () => {
    it('waits until the reset time Nuitee sends', () => {
      expect(
        rateLimitDelayMs({ resetHeader: '1000', retryAfterHeader: null, attempt: 0, now: 997_000 }),
      ).toBe(3250);
    });

    it('falls back to retry-after, then to doubling', () => {
      expect(
        rateLimitDelayMs({ resetHeader: null, retryAfterHeader: '2', attempt: 0, now: 0 }),
      ).toBe(2000);
      expect(
        rateLimitDelayMs({ resetHeader: null, retryAfterHeader: null, attempt: 2, now: 0 }),
      ).toBe(4000);
    });

    it('keeps the wait between half a second and ten seconds', () => {
      expect(
        rateLimitDelayMs({ resetHeader: '1', retryAfterHeader: null, attempt: 0, now: 5000 }),
      ).toBe(500);
      expect(
        rateLimitDelayMs({ resetHeader: null, retryAfterHeader: '60', attempt: 0, now: 0 }),
      ).toBe(10_000);
    });
  });

  describe(hotelCancelTerms, () => {
    const now = Date.parse('2026-12-03T12:00:00Z');

    it('reads a refundable booking before its deadline as free', () => {
      expect(
        hotelCancelTerms({ refundable: true, freeCancelUntil: '2026-12-19T20:00:00Z', now }),
      ).toBe('free');
    });

    it('reads a refundable booking past its deadline, or without one, as late', () => {
      expect(
        hotelCancelTerms({ refundable: true, freeCancelUntil: '2026-12-01T20:00:00Z', now }),
      ).toBe('late');
      expect(hotelCancelTerms({ refundable: true, freeCancelUntil: undefined, now })).toBe('late');
    });

    it('reads a non-refundable booking as refunding nothing', () => {
      expect(hotelCancelTerms({ refundable: false, freeCancelUntil: undefined, now })).toBe('none');
    });
  });

  describe(readFareTerms, () => {
    it('reads a refund that costs a fee and comes as a voucher', () => {
      expect(
        readFareTerms({
          refundable: true,
          changeable: true,
          hasRefundFee: true,
          hasChangeFee: true,
          summary: [
            { level: 'warning', message: 'Refundable with penalty' },
            { level: 'warning', message: 'Refund fee: from 135.88 USD' },
            { level: 'warning', message: 'Refund issued as voucher only' },
            { level: 'warning', message: 'Change fee: from 135.88 USD' },
          ],
        }),
      ).toStrictEqual({
        refund: 'fee',
        change: 'fee',
        voucherOnly: true,
        feeNotes: ['Refund fee: from 135.88 USD', 'Change fee: from 135.88 USD'],
      });
    });

    it('reads free changes on a non-refundable fare', () => {
      expect(readFareTerms({ refundable: false, changeable: true })).toStrictEqual({
        refund: 'none',
        change: 'free',
        voucherOnly: false,
        feeNotes: [],
      });
    });
  });

  describe(parseFlightOffers, () => {
    it('lists offers cheapest first with both legs', () => {
      const { offers, skipped } = parseFlightOffers({
        data: [{ journeys: [roundTrip, nonstop], searchId: 's1' }],
      });

      expect(skipped).toBe(0);
      expect(offers.map((offer) => offer.offerId)).toStrictEqual(['offer-a', 'offer-b']);
      expect(offers[1]?.outbound).toStrictEqual({
        from: 'BNA',
        to: 'LAS',
        departAt: '2026-12-24T08:00:00',
        arriveAt: '2026-12-24T23:00:00',
        stops: 1,
        minutes: 240,
        flights: ['NU 10', 'NU 11'],
      });
      expect(offers[1]?.inbound?.to).toBe('BNA');
      expect(offers[0]?.carrier).toBe('Nuitée Air');
    });

    it('skips a journey with an unexpected shape instead of failing', () => {
      const { offers, skipped } = parseFlightOffers({
        data: [{ journeys: [{ segments: [] }, nonstop] }],
      });

      expect(skipped).toBe(1);
      expect(offers).toHaveLength(1);
    });

    it('returns no offers for an empty search', () => {
      expect(parseFlightOffers({ data: null }).offers).toStrictEqual([]);
    });
  });

  describe(pickHotelPhoto, () => {
    const images = [
      { url: 'gym.jpg', caption: 'activities & amenities', defaultImage: true },
      { url: 'room.jpg', caption: 'hotel room' },
      { url: 'front.jpg', caption: 'building' },
    ];

    it('keeps the main photo when it shows the hotel', () => {
      expect(pickHotelPhoto({ mainPhoto: 'room.jpg', images })).toBe('room.jpg');
    });

    it('swaps a gym main photo for the outside of the hotel', () => {
      expect(pickHotelPhoto({ mainPhoto: 'gym.jpg', images })).toBe('front.jpg');
    });

    it('falls back to a room when there is no outside shot', () => {
      expect(pickHotelPhoto({ mainPhoto: 'gym.jpg', images: images.slice(0, 2) })).toBe('room.jpg');
    });

    it('keeps the main photo when nothing better is captioned', () => {
      expect(pickHotelPhoto({ mainPhoto: 'gym.jpg', images: images.slice(0, 1) })).toBe('gym.jpg');
    });

    it('keeps an uncaptioned main photo', () => {
      expect(pickHotelPhoto({ mainPhoto: 'plain.jpg', images })).toBe('plain.jpg');
    });
  });

  describe(parseHotelOffers, () => {
    it('joins rates to hotel cards, cheapest first', () => {
      const { offers } = parseHotelOffers({
        data: [
          hotelRates({
            hotelId: 'h2',
            offerId: 'o2',
            total: 58.77,
            refundableTag: 'NRFN',
            taxesIncluded: false,
          }),
          hotelRates({
            hotelId: 'h1',
            offerId: 'o1',
            total: 29.73,
            refundableTag: 'RFN',
            taxesIncluded: true,
          }),
        ],
        hotels: [
          {
            id: 'h1',
            name: 'Horseshoe Las Vegas',
            stars: 3,
            rating: 8,
            review_count: 2052,
            city_name: 'Las Vegas',
          },
        ],
      });

      expect(offers.map((offer) => offer.offerId)).toStrictEqual(['o1', 'o2']);
      expect(offers[0]).toMatchObject({
        name: 'Horseshoe Las Vegas',
        stars: 3,
        total: 29.73,
        suggestedSellingPrice: 31.73,
        commission: 2.69,
        refundable: true,
        payAtHotel: [],
        cancelBy: '2026-12-19 20:00:00',
      });
      expect(offers[1]).toMatchObject({
        name: 'h2',
        refundable: false,
        payAtHotel: [{ description: 'Resort fee', amount: 49.95, currency: 'USD' }],
      });
    });

    it('skips a hotel without room types', () => {
      const { offers, skipped } = parseHotelOffers({
        data: [{ hotelId: 'h3', roomTypes: [] }],
        hotels: [],
      });

      expect(offers).toStrictEqual([]);
      expect(skipped).toBe(1);
    });
  });

  describe('booking responses', () => {
    it('reads a flight booking wrapped in a list', () => {
      const booking = flightBookingSchema.parse({
        data: [
          {
            booking: {
              bookingId: 'b1',
              status: 'CONFIRMED',
              order: {
                reference: { airlineBookings: [{ airlineCode: 'NU', airlinePnr: 'ABC123' }] },
              },
            },
          },
        ],
      });

      expect(booking).toStrictEqual({
        bookingId: 'b1',
        status: 'CONFIRMED',
        airlinePnrs: ['NU ABC123'],
      });
    });

    it('reads a flight cancellation quote with its penalties', () => {
      const [quote] = flightCancellationQuoteSchema.parse({
        data: {
          confidence: 'HIGH',
          isRefundable: true,
          isVoidable: false,
          refund: { display: { amount: 40.22 } },
          penalties: [{ type: 'CANCELLATION', pricing: { display: { amount: 281.55 } } }],
        },
      });

      expect(quote).toMatchObject({
        refundable: true,
        voidable: false,
        refund: 40.22,
        penalty: 281.55,
      });
    });

    it('reads a hotel cancellation', () => {
      expect(
        hotelCancellationSchema.parse({
          data: { status: 'CANCELLED', cancellation_fee: 0, refund_amount: 29.73, currency: 'USD' },
        }),
      ).toStrictEqual({ status: 'CANCELLED', fee: 0, refund: 29.73, currency: 'USD' });
    });
  });
});
