import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/libs/DB';
import { bookTrip, cancelTripItem, getTrip } from '@/libs/TripBooking';
import { tripBookingItemSchema, tripBookingSchema } from '@/models/Schema';
import type { TripBooking } from '@/validations/TripBookingValidation';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

// Runs the hub's booking flow, as the booking page and its form do, against the Nuitee sandbox and the local
// database: holds, books, books again from the same form, then cancels. afterAll cancels anything left booked and
// deletes the test trips.
describe.runIf(isSandbox)('Trip booking in the sandbox', () => {
  const state = {
    input: undefined as TripBooking | undefined,
    tripId: 0,
    references: [] as string[],
  };

  /**
   * Returns the booking form built in the first step.
   * @returns The form.
   * @throws {Error} When the first step didn't build it.
   */
  const builtInput = () => {
    if (!state.input) {
      throw new Error('The first step did not build the booking form');
    }

    return state.input;
  };

  afterAll(async () => {
    const nuitee = requireSandbox();
    const trips = await db
      .select({ id: tripBookingSchema.id })
      .from(tripBookingSchema)
      .where(inArray(tripBookingSchema.reference, state.references));
    const tripIds = trips.map((trip) => trip.id);
    const items =
      tripIds.length === 0
        ? []
        : await db
            .select()
            .from(tripBookingItemSchema)
            .where(inArray(tripBookingItemSchema.tripId, tripIds));
    await Promise.allSettled(
      items
        .filter((item) => item.status === 'booked' && item.bookingId)
        .map(async (item) =>
          item.kind === 'flight'
            ? await nuitee.cancelFlight(item.bookingId ?? '')
            : await nuitee.cancelHotel(item.bookingId ?? ''),
        ),
    );

    if (tripIds.length > 0) {
      await db.delete(tripBookingItemSchema).where(inArray(tripBookingItemSchema.tripId, tripIds));
      await db.delete(tripBookingSchema).where(inArray(tripBookingSchema.id, tripIds));
    }
  });

  it('refuses to book when a held price is above the agreed one, and saves nothing', async () => {
    const nuitee = requireSandbox();
    const [flights, hotels] = await Promise.all([
      nuitee.searchFlights({
        origin: sandboxTrip.from,
        destination: sandboxTrip.to,
        departureDate: sandboxTrip.depart,
        returnDate: sandboxTrip.return,
        adults: 1,
      }),
      nuitee.searchHotels({
        where: { iataCode: sandboxTrip.to },
        checkin: sandboxTrip.depart,
        checkout: sandboxTrip.return,
        adults: 1,
        marginPercent: sandboxTrip.hotelMargin,
        refundableOnly: true,
      }),
    ]);
    // As the booking page does: verify the flight, hold the hotel, show both prices.
    const flight = await nuitee.verifyFlight(sandboxTrip.pickFlight(flights.offers).offerId);
    const hotel = await sandboxTrip.prebookFirstHotel(nuitee, hotels.offers);
    const hotelInput = {
      offerId: hotel.offerId,
      total: hotel.price,
      currency: hotel.currency,
      commission: hotel.commission,
      summary: `${hotel.hotelName}, sandbox test`,
      checkin: hotel.checkin,
      checkout: hotel.checkout,
    };
    state.input = {
      reference: crypto.randomUUID(),
      mode: 'sandbox',
      confirm: 'on',
      email: sandboxTrip.traveler.email,
      phoneCountryCode: sandboxTrip.contact.phoneCountryCode,
      phoneNumber: sandboxTrip.contact.phoneNumber,
      travelers: [sandboxTrip.passenger],
      flight: {
        offerId: flight.offerId,
        total: flight.total,
        currency: flight.currency,
        summary: `${flight.carrier}, sandbox test`,
        startDate: sandboxTrip.depart,
        endDate: sandboxTrip.return,
      },
      hotel: hotelInput,
    };
    const cheaper: TripBooking = {
      ...state.input,
      reference: crypto.randomUUID(),
      hotel: { ...hotelInput, total: 1 },
    };
    state.references.push(state.input.reference, cheaper.reference);

    const result = await bookTrip({ nuitee, input: cheaper, userId: 'sandbox-test' });
    const saved = await db
      .select()
      .from(tripBookingSchema)
      .where(eq(tripBookingSchema.reference, cheaper.reference));

    expect(result.outcome).toBe('price_changed');
    expect(saved).toHaveLength(0);
  });

  it('holds both again, books the flight then the hotel, and saves both', async () => {
    const result = await bookTrip({
      nuitee: requireSandbox(),
      input: builtInput(),
      userId: 'sandbox-test',
    });
    state.tripId = result.outcome === 'booked' ? result.tripId : 0;
    const trip = await getTrip(state.tripId);

    expect(result.outcome).toBe('booked');
    expect(trip?.items.map((item) => [item.kind, item.status])).toStrictEqual([
      ['flight', 'booked'],
      ['hotel', 'booked'],
    ]);
    expect(trip?.items.every((item) => item.bookingId)).toBeTruthy();
  });

  it('opens the same trip when the same form is sent again, without booking twice', async () => {
    const result = await bookTrip({
      nuitee: requireSandbox(),
      input: builtInput(),
      userId: 'sandbox-test',
    });
    const trip = await getTrip(state.tripId);

    expect(result).toStrictEqual({ outcome: 'booked', tripId: state.tripId });
    expect(trip?.items).toHaveLength(2);
  });

  it('cancels both and records the refunds', async () => {
    const nuitee = requireSandbox();
    const booked = await getTrip(state.tripId);

    for (const item of booked?.items ?? []) {
      // One at a time, as the admin cancels them.
      // oxlint-disable-next-line no-await-in-loop
      await cancelTripItem({ nuitee, itemId: item.id });
    }

    const trip = await getTrip(state.tripId);

    expect(trip?.items.map((item) => item.status)).toStrictEqual(
      expect.arrayContaining([expect.stringMatching(/^cancel/u)]),
    );
    expect(trip?.items.every((item) => item.status.startsWith('cancel'))).toBeTruthy();
    expect(trip?.items.every((item) => item.error === null)).toBeTruthy();
  });
});
