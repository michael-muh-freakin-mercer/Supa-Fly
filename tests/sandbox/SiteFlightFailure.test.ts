import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/libs/DB';
import type { NuiteeClient } from '@/libs/NuiteeConnect';
import { pricePick } from '@/libs/PickPricing';
import { bookLeg, confirmPrice, getSiteTrip, holdFlight, holdHotel } from '@/libs/SiteBooking';
import { createBuild, finishBuild } from '@/libs/TripBuild';
import { tripBookingItemSchema, tripBookingSchema, tripBuildSchema } from '@/models/Schema';
import { NuiteeError } from '@/utils/NuiteeConnect';
import type { TripRequest } from '@/utils/SitePackage';
import { editorsPicksSchema, isBookablePick } from '@/validations/EditorsPickValidation';
import type { TravelerDetails } from '@/validations/TravelerValidation';
import { payWithTestCard } from './PaymentSdk';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

const pick = editorsPicksSchema
  .parse(JSON.parse(readFileSync('tests/fixtures/editors-picks.json', 'utf-8')))
  .find(isBookablePick);

const traveler: TravelerDetails = {
  travelers: [
    {
      firstName: sandboxTrip.passenger.firstName,
      lastName: sandboxTrip.passenger.lastName,
      birthday: sandboxTrip.passenger.birthday,
      gender: sandboxTrip.passenger.gender,
    },
  ],
  email: sandboxTrip.traveler.email,
  phoneNumber: sandboxTrip.contact.phoneNumber,
  state: 'TN',
};

// Runs a site trip the checkout's way against the sandbox and the local database, then forces the flight booking to
// fail after the hotel booked: the hotel must be cancelled and the trip flagged for an admin. The steps run in order
// and share the trip; afterAll cancels a hotel a failed step left booked and deletes the test rows.
describe.runIf(isSandbox)('Site flight failure in the sandbox', () => {
  const state = { buildId: '', reference: '' };

  afterAll(async () => {
    const trip = state.reference ? await getSiteTrip(state.reference) : undefined;

    if (trip?.hotel?.status === 'booked' && trip.hotel.bookingId) {
      await requireSandbox()
        .cancelHotel(trip.hotel.bookingId)
        .catch(() => null);
    }

    if (trip) {
      await db.delete(tripBookingItemSchema).where(eq(tripBookingItemSchema.tripId, trip.id));
      await db.delete(tripBookingSchema).where(eq(tripBookingSchema.id, trip.id));
    }

    if (state.buildId) {
      await db.delete(tripBuildSchema).where(eq(tripBuildSchema.id, state.buildId));
    }
  });

  it('prices the fixture pick and holds its flight and hotel', async () => {
    const nuitee = requireSandbox();
    const request: TripRequest = {
      checkin: sandboxTrip.depart,
      checkout: sandboxTrip.return,
      origin: sandboxTrip.from,
      adults: 1,
      budgetCents: undefined,
      occasion: undefined,
      pinned: undefined,
      pick: pick?.slug,
    };
    state.buildId = await createBuild({
      kind: 'pick',
      cacheKey: `sandbox-flight-failure:${Date.now()}`,
      profileId: undefined,
      request,
    });

    if (!pick) {
      throw new Error('The picks fixture has no pick we book');
    }

    const priced = await pricePick({ nuitee, pick, request, sessionId: state.buildId });

    if ('failed' in priced) {
      throw new Error(`The fixture pick didn't price: no ${priced.failed}`);
    }

    await finishBuild(state.buildId, { packages: [priced], nothingFits: undefined });
    const flight = await holdFlight({ nuitee, buildId: state.buildId, index: 0, traveler });
    state.reference = flight.outcome === 'held' ? flight.reference : '';
    const hotel = await holdHotel({ nuitee, reference: state.reference });

    if (hotel.outcome === 'confirm_price') {
      await confirmPrice(state.reference);
    }

    expect(flight.outcome).toBe('held');
    expect(['held', 'confirm_price']).toContain(hotel.outcome);
  });

  it('books the hotel after its card is paid', async () => {
    const held = await getSiteTrip(state.reference);
    const paid = await payWithTestCard(held?.hotel?.secretKey ?? '');
    const trip = await bookLeg({
      nuitee: requireSandbox(),
      reference: state.reference,
      leg: 'hotel',
    });

    expect([paid, trip?.hotel?.status]).toStrictEqual(['succeeded', 'booked']);
  });

  it('cancels the hotel and flags the trip when the flight booking fails', async () => {
    const nuitee = requireSandbox();
    const failingFlight: NuiteeClient = {
      ...nuitee,
      bookFlight: async () =>
        await Promise.reject(
          new NuiteeError({
            status: 500,
            code: 'forced_failure',
            endpoint: 'POST /flights/bookings',
            message: 'forced by the test',
          }),
        ),
    };
    const trip = await bookLeg({
      nuitee: failingFlight,
      reference: state.reference,
      leg: 'flight',
    });

    expect([trip?.siteStatus, trip?.flight?.status, trip?.hotel?.status]).toStrictEqual([
      'needs_attention',
      'failed',
      'cancelled',
    ]);
  });
});
