import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tripBookingItemSchema, tripBookingSchema, tripBuildSchema } from '@/models/Schema';
import type { FlightLeg } from '@/utils/NuiteeConnect';
import type { PackageHotel, SitePackage } from '@/utils/SitePackage';
import { db } from './DB';
import type { StubbedRequest } from './NuiteeStub';
import { stubNuitee } from './NuiteeStub';
import { bookLeg, expireHolds, getSiteTrip, holdFlight, holdHotel } from './SiteBooking';
import { createBuild, finishBuild } from './TripBuild';

// The app's database, swapped for an in-memory Postgres. It is PGlite, not node-postgres, so the typed
// `import('./DB')` form can't describe it.
// oxlint-disable-next-line vitest/prefer-import-in-mock
vi.mock('./DB', async () => {
  const { createTestDb } = await import('./TestDb');

  return { db: await createTestDb() };
});

const leg = (from: string, to: string, departAt: string): FlightLeg => ({
  from,
  to,
  departAt,
  arriveAt: departAt.replace(/T\d\d/u, 'T23'),
  stops: 0,
  minutes: 120,
  flights: ['ND 100'],
});

const hotel: PackageHotel = {
  hotelId: 'lp1',
  offerId: 'hotel-offer',
  name: 'Hotel Test',
  stars: 4,
  rating: undefined,
  reviewCount: undefined,
  photo: undefined,
  address: undefined,
  total: 300,
  currency: 'USD',
  payAtHotel: [],
  refundable: true,
  cancelTimes: [],
  roomName: undefined,
  board: undefined,
};

const pkg: SitePackage = {
  place: {
    id: 'austin',
    city: 'Austin',
    region: 'Texas',
    airport: 'AUS',
    lat: 30.27,
    lon: -97.74,
    timeZone: 'America/Chicago',
    photo: undefined,
    photoCredit: undefined,
  },
  origin: 'BNA',
  checkin: '2027-03-12',
  checkout: '2027-03-15',
  nights: 3,
  adults: 1,
  flight: {
    offerId: 'flight-offer',
    expiresAt: undefined,
    carrier: 'Nuitée Air',
    total: 400,
    currency: 'USD',
    base: undefined,
    taxes: undefined,
    outbound: leg('BNA', 'AUS', '2027-03-12T09:00:00'),
    inbound: leg('AUS', 'BNA', '2027-03-15T13:00:00'),
    refund: 'none',
    change: 'none',
    voucherOnly: false,
    feeNotes: [],
    fareFamily: undefined,
    hasCarryOnBag: true,
    hasCheckedBag: false,
  },
  sessionId: 'session',
  hotels: [hotel],
  acts: [],
  eves: [],
  dayIdeas: [],
  price: {
    totalCents: 70_000,
    flightCents: 40_000,
    hotelNowCents: 30_000,
    atHotelCents: 0,
    perPersonCents: undefined,
    hasUnpricedFee: false,
    currency: 'USD',
  },
  why: undefined,
  pick: undefined,
};

type LegRow = Pick<
  typeof tripBookingItemSchema.$inferInsert,
  'status' | 'transactionId' | 'bookingId' | 'paidAt'
>;

/**
 * Saves a site trip with the legs given, the way checkout leaves it.
 * @param options - The trip's status and its legs.
 * @returns The trip's reference.
 */
const saveTrip = async (options: {
  siteStatus: typeof tripBookingSchema.$inferInsert.siteStatus;
  flight: LegRow;
  hotel?: LegRow;
}) => {
  const reference = `trip-${crypto.randomUUID()}`;
  const [trip] = await db
    .insert(tripBookingSchema)
    .values({
      reference,
      mode: 'sandbox',
      travelerName: 'Ada Lovelace',
      travelerEmail: 'ada@example.com',
      createdBy: 'site',
      siteStatus: options.siteStatus,
      details: pkg,
      contact: {
        travelers: [{ firstName: 'Ada', lastName: 'Lovelace' }],
        email: 'ada@example.com',
        phoneNumber: '6155550100',
        state: 'TN',
      },
    })
    .returning({ id: tripBookingSchema.id });
  const tripId = trip?.id ?? 0;
  const common = { tripId, startDate: pkg.checkin, currency: 'USD' };
  await db.insert(tripBookingItemSchema).values([
    {
      ...common,
      ...options.flight,
      kind: 'flight',
      summary: 'BNA ⇄ AUS',
      totalCents: 40_000,
      prebookId: 'flight-prebook',
    },
    ...(options.hotel
      ? [
          {
            ...common,
            ...options.hotel,
            kind: 'hotel' as const,
            summary: hotel.name,
            totalCents: 30_000,
            prebookId: 'hotel-prebook',
          },
        ]
      : []),
  ]);

  return reference;
};

/**
 * Lists what a set of requests sent as payment.
 * @param requests - The requests.
 * @returns Each request's payment method.
 */
const paymentMethods = (requests: StubbedRequest[]) =>
  requests.flatMap(
    (request) => JSON.stringify(request.body ?? {}).match(/ACC_CREDIT_CARD|TRANSACTION_ID/gu) ?? [],
  );

const cancelledHotel = { data: { status: 'CANCELLED', refund_amount: 300, currency: 'USD' } };

describe('SiteBooking', () => {
  beforeEach(async () => {
    await db.delete(tripBookingItemSchema);
    await db.delete(tripBookingSchema);
    await db.delete(tripBuildSchema);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe(bookLeg, () => {
    it('books a paid hotel on its SDK transaction', async () => {
      const { nuitee, requests } = stubNuitee({
        'POST /rates/book': { data: { bookingId: 'hotel-booking', status: 'CONFIRMED' } },
      });
      const reference = await saveTrip({
        siteStatus: 'held',
        flight: { status: 'held', transactionId: 'tx-flight' },
        hotel: { status: 'held', transactionId: 'tx-hotel' },
      });
      const trip = await bookLeg({ nuitee, reference, leg: 'hotel' });

      expect(trip?.hotel?.status).toBe('booked');
      expect(requests.map((request) => request.body)).toMatchObject([
        { payment: { method: 'TRANSACTION_ID', transactionId: 'tx-hotel' } },
      ]);
    });

    it('fails a hotel leg without an SDK transaction and never calls Nuitee', async () => {
      const { nuitee, requests } = stubNuitee({});
      const reference = await saveTrip({
        siteStatus: 'held',
        flight: { status: 'held', transactionId: 'tx-flight' },
        hotel: { status: 'held', transactionId: null },
      });
      const trip = await bookLeg({ nuitee, reference, leg: 'hotel' });

      expect(requests).toStrictEqual([]);
      expect([trip?.siteStatus, trip?.hotel?.status]).toStrictEqual(['needs_attention', 'failed']);
    });

    it('fails a flight leg without an SDK transaction and cancels the booked hotel', async () => {
      const { nuitee, requests } = stubNuitee({ 'PUT /bookings/hotel-booking': cancelledHotel });
      const reference = await saveTrip({
        siteStatus: 'paying',
        flight: { status: 'held', transactionId: null },
        hotel: {
          status: 'booked',
          transactionId: 'tx-hotel',
          bookingId: 'hotel-booking',
          paidAt: new Date(),
        },
      });
      const trip = await bookLeg({ nuitee, reference, leg: 'flight' });

      expect(requests.map((request) => request.endpoint)).toStrictEqual([
        'PUT /bookings/hotel-booking',
      ]);
      expect(paymentMethods(requests)).toStrictEqual([]);
      expect([trip?.siteStatus, trip?.flight?.status, trip?.hotel?.status]).toStrictEqual([
        'needs_attention',
        'failed',
        'cancelled',
      ]);
    });
  });

  describe(holdFlight, () => {
    it('refuses a flight hold that comes back without SDK ids', async () => {
      const { nuitee } = stubNuitee({
        'POST /flights/prebooks': {
          data: { prebookId: 'flight-prebook', price: 400, currency: 'USD' },
        },
      });
      const buildId = await createBuild({
        kind: 'pick',
        cacheKey: 'test',
        profileId: undefined,
        request: {
          checkin: pkg.checkin,
          checkout: pkg.checkout,
          origin: pkg.origin,
          adults: 1,
          budgetCents: undefined,
          occasion: undefined,
          pinned: undefined,
          pick: undefined,
        },
      });
      await finishBuild(buildId, { packages: [pkg], nothingFits: undefined });
      const result = await holdFlight({
        nuitee,
        buildId,
        index: 0,
        traveler: {
          travelers: [
            { firstName: 'Ada', lastName: 'Lovelace', birthday: '1990-12-10', gender: 'F' },
          ],
          email: 'ada@example.com',
          phoneNumber: '6155550100',
          state: 'TN',
        },
      });
      const trips = await db.select().from(tripBookingSchema);
      const items = await db.select().from(tripBookingItemSchema);

      expect(result).toStrictEqual({ outcome: 'refused', reason: 'unavailable' });
      expect(trips.map((trip) => trip.siteStatus)).toStrictEqual(['released']);
      expect(items).toStrictEqual([]);
    });
  });

  describe(holdHotel, () => {
    it('refuses a hotel hold that comes back without SDK ids', async () => {
      const { nuitee } = stubNuitee({
        'POST /rates/prebook': {
          data: {
            prebookId: 'hotel-prebook',
            hotelId: hotel.hotelId,
            checkin: pkg.checkin,
            checkout: pkg.checkout,
            price: 300,
            currency: 'USD',
          },
        },
      });
      const reference = await saveTrip({
        siteStatus: 'holding',
        flight: { status: 'held', transactionId: 'tx-flight' },
      });
      const result = await holdHotel({ nuitee, reference });
      const trip = await getSiteTrip(reference);

      expect(result).toStrictEqual({ outcome: 'none' });
      expect([trip?.siteStatus, trip?.hotel]).toStrictEqual(['released', undefined]);
    });
  });

  describe(expireHolds, () => {
    it("cancels an unpaid flight's hotel once when two runs overlap", async () => {
      const { nuitee, requests } = stubNuitee({ 'PUT /bookings/hotel-booking': cancelledHotel });
      const now = new Date();
      const reference = await saveTrip({
        siteStatus: 'paying',
        flight: { status: 'held', transactionId: 'tx-flight' },
        hotel: {
          status: 'booked',
          transactionId: 'tx-hotel',
          bookingId: 'hotel-booking',
          paidAt: new Date(now.getTime() - 60 * 60 * 1000),
        },
      });
      const runs = await Promise.all([expireHolds(nuitee, now), expireHolds(nuitee, now)]);
      const trip = await getSiteTrip(reference);

      expect(runs.reduce((sum, run) => sum + run.cancelled, 0)).toBe(1);
      expect(requests.map((request) => request.endpoint)).toStrictEqual([
        'PUT /bookings/hotel-booking',
      ]);
      expect([trip?.siteStatus, trip?.hotel?.status]).toStrictEqual(['cancelled', 'cancelled']);
    });
  });
});
