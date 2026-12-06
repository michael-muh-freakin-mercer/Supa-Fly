import { desc, eq, inArray } from 'drizzle-orm';
import { tripBookingItemSchema, tripBookingSchema } from '@/models/Schema';
import { NuiteeError } from '@/utils/NuiteeConnect';
import { priceRose, toCents } from '@/utils/TripBooking';
import type { TripBooking } from '@/validations/TripBookingValidation';
import { db } from './DB';
import { logger } from './Logger';
import type { BookingPayment, NuiteeClient } from './NuiteeConnect';

export type TripItem = typeof tripBookingItemSchema.$inferSelect;
type ItemUpdate = Partial<typeof tripBookingItemSchema.$inferInsert>;

// The admin's bookings charge the card saved on the Nuitee account (SpinTrip docs/DECISIONS.md, D-001).
const ACCOUNT_CARD: BookingPayment = { method: 'ACC_CREDIT_CARD' };

export type BookTripResult =
  | { outcome: 'booked'; tripId: number }
  | { outcome: 'hold_failed'; kind: 'flight' | 'hotel'; message: string }
  | { outcome: 'price_changed'; flightTotal: number | undefined; hotelTotal: number | undefined };

/**
 * Describes an error for the item's record, without anything secret.
 * @param error - What a Nuitee call threw.
 * @returns A short description.
 */
const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Checks whether a call timed out, in which case Nuitee may have acted on it.
 * @param error - What a Nuitee call threw.
 * @returns True on a timeout.
 */
const isTimeout = (error: unknown) => error instanceof NuiteeError && error.code === 'timeout';

const updateItem = async (itemId: number, values: ItemUpdate) => {
  await db.update(tripBookingItemSchema).set(values).where(eq(tripBookingItemSchema.id, itemId));
};

/**
 * Holds the flight and the hotel again, both before booking either (SpinTrip docs/DECISIONS.md, D-004), and checks
 * that neither costs more than the admin agreed to.
 * @param nuitee - The client.
 * @param input - The booking form.
 * @returns The holds, or why they can't be booked.
 */
const holdTrip = async (nuitee: NuiteeClient, input: TripBooking) => {
  const [lead] = input.travelers;
  const contact = {
    firstName: lead?.firstName ?? '',
    lastName: lead?.lastName ?? '',
    email: input.email,
    phoneCountryCode: input.phoneCountryCode,
    phoneNumber: input.phoneNumber,
  };
  const passengers = input.travelers.flatMap((traveler) =>
    traveler.birthday && traveler.gender && traveler.nationality
      ? [
          {
            ...traveler,
            birthday: traveler.birthday,
            gender: traveler.gender,
            nationality: traveler.nationality,
          },
        ]
      : [],
  );
  const [flight, hotel] = await Promise.allSettled([
    input.flight && nuitee.prebookFlight({ offerId: input.flight.offerId, contact, passengers }),
    input.hotel && nuitee.prebookHotel(input.hotel.offerId),
  ]);

  if (flight.status === 'rejected') {
    return {
      outcome: 'hold_failed' as const,
      kind: 'flight' as const,
      message: describeError(flight.reason),
    };
  }

  if (hotel.status === 'rejected') {
    return {
      outcome: 'hold_failed' as const,
      kind: 'hotel' as const,
      message: describeError(hotel.reason),
    };
  }

  const flightRose =
    input.flight &&
    flight.value &&
    priceRose({ agreed: input.flight.total, held: flight.value.price });
  const hotelRose =
    input.hotel && hotel.value && priceRose({ agreed: input.hotel.total, held: hotel.value.price });

  if (flightRose || hotelRose) {
    return {
      outcome: 'price_changed' as const,
      flightTotal: flight.value?.price,
      hotelTotal: hotel.value?.price,
    };
  }

  return { outcome: 'held' as const, contact, flight: flight.value, hotel: hotel.value };
};

/**
 * Saves the trip under the form's reference. A second send of the same form finds the first trip instead.
 * @param input - The booking form.
 * @param createdBy - The admin booking it.
 * @returns The trip id, and whether this call created it.
 */
const claimTrip = async (input: TripBooking, createdBy: string) => {
  const [lead] = input.travelers;
  const [created] = await db
    .insert(tripBookingSchema)
    .values({
      reference: input.reference,
      mode: input.mode,
      travelerName: `${lead?.firstName ?? ''} ${lead?.lastName ?? ''}`.trim(),
      travelerEmail: input.email,
      createdBy,
    })
    .onConflictDoNothing({ target: tripBookingSchema.reference })
    .returning({ id: tripBookingSchema.id });

  if (created) {
    return { tripId: created.id, isNew: true };
  }

  const [existing] = await db
    .select({ id: tripBookingSchema.id })
    .from(tripBookingSchema)
    .where(eq(tripBookingSchema.reference, input.reference));

  if (!existing) {
    throw new Error(`Trip ${input.reference} could neither be saved nor found`);
  }

  return { tripId: existing.id, isNew: false };
};

/**
 * Books a held flight and records the outcome. A timeout leaves it `unknown`: Nuitee may have booked it.
 * @param nuitee - The client.
 * @param options - The item and its prebook.
 * @returns True when the flight is booked.
 */
const bookFlightItem = async (
  nuitee: NuiteeClient,
  options: { itemId: number; prebookId: string },
) => {
  try {
    const booking = await nuitee.bookFlight(options.prebookId, { payment: ACCOUNT_CARD });
    await updateItem(options.itemId, {
      status: 'booked',
      bookingId: booking.bookingId,
      supplierStatus: booking.status,
      confirmation: booking.airlinePnrs.join(', ') || null,
    });

    return true;
  } catch (error) {
    logger.error('Flight booking failed', { itemId: options.itemId, error: describeError(error) });
    await updateItem(options.itemId, {
      status: isTimeout(error) ? 'unknown' : 'failed',
      error: describeError(error),
    });

    return false;
  }
};

/**
 * Books a held hotel and records the outcome. On a timeout it looks the booking up by the trip's reference before
 * calling it `unknown`.
 * @param nuitee - The client.
 * @param options - The item, its prebook, the trip reference and the lead traveler.
 */
const bookHotelItem = async (
  nuitee: NuiteeClient,
  options: {
    itemId: number;
    prebookId: string;
    reference: string;
    holder: { firstName: string; lastName: string; email: string };
  },
) => {
  try {
    const booking = await nuitee.bookHotel({
      prebookId: options.prebookId,
      clientReference: options.reference,
      holder: options.holder,
      guests: [options.holder],
      payment: ACCOUNT_CARD,
    });
    await updateItem(options.itemId, {
      status: 'booked',
      bookingId: booking.bookingId,
      supplierStatus: booking.status,
      confirmation: booking.hotelConfirmationCode ?? null,
    });
  } catch (error) {
    logger.error('Hotel booking failed', { itemId: options.itemId, error: describeError(error) });
    const matches = isTimeout(error)
      ? await nuitee.findHotelBookings(options.reference).catch(() => [])
      : [];
    const [found] = matches;
    await updateItem(
      options.itemId,
      found
        ? { status: 'booked', bookingId: found.bookingId, supplierStatus: found.status }
        : { status: isTimeout(error) ? 'unknown' : 'failed', error: describeError(error) },
    );
  }
};

/**
 * Holds and books a trip: the flight first, then the hotel, charged to the card on the Nuitee account. Nothing is
 * booked when a hold fails or a price rose. When the flight doesn't book, the hotel isn't booked either.
 * @param options - The client, the validated form and the admin booking it.
 * @returns The trip, or why nothing was booked.
 */
export const bookTrip = async (options: {
  nuitee: NuiteeClient;
  input: TripBooking;
  userId: string;
}): Promise<BookTripResult> => {
  const { input, nuitee } = options;
  const [sent] = await db
    .select({ id: tripBookingSchema.id })
    .from(tripBookingSchema)
    .where(eq(tripBookingSchema.reference, input.reference));

  if (sent) {
    // The same form, sent again: open the trip it booked rather than holding again.
    return { outcome: 'booked', tripId: sent.id };
  }

  const hold = await holdTrip(nuitee, input);

  if (hold.outcome !== 'held') {
    return hold;
  }

  const { tripId, isNew } = await claimTrip(input, options.userId);

  if (!isNew) {
    return { outcome: 'booked', tripId };
  }

  const items = await db
    .insert(tripBookingItemSchema)
    .values([
      ...(input.flight && hold.flight
        ? [
            {
              tripId,
              kind: 'flight' as const,
              status: 'booking' as const,
              summary: input.flight.summary,
              startDate: input.flight.startDate,
              endDate: input.flight.endDate,
              totalCents: toCents(hold.flight.price),
              currency: hold.flight.currency,
              prebookId: hold.flight.prebookId,
            },
          ]
        : []),
      ...(input.hotel && hold.hotel
        ? [
            {
              tripId,
              kind: 'hotel' as const,
              status: 'booking' as const,
              summary: input.hotel.summary,
              startDate: hold.hotel.checkin,
              endDate: hold.hotel.checkout,
              totalCents: toCents(hold.hotel.price),
              currency: hold.hotel.currency,
              commissionCents:
                hold.hotel.commission === undefined ? null : toCents(hold.hotel.commission),
              payAtHotel: hold.hotel.payAtHotel,
              prebookId: hold.hotel.prebookId,
            },
          ]
        : []),
    ])
    .returning();
  const flightItem = items.find((item) => item.kind === 'flight');
  const hotelItem = items.find((item) => item.kind === 'hotel');
  const flightBooked = flightItem
    ? await bookFlightItem(nuitee, { itemId: flightItem.id, prebookId: flightItem.prebookId })
    : true;

  if (hotelItem && !flightBooked) {
    await updateItem(hotelItem.id, { status: 'not_booked' });
  } else if (hotelItem) {
    await bookHotelItem(nuitee, {
      itemId: hotelItem.id,
      prebookId: hotelItem.prebookId,
      reference: input.reference,
      holder: {
        firstName: hold.contact.firstName,
        lastName: hold.contact.lastName,
        email: input.email,
      },
    });
  }

  return { outcome: 'booked', tripId };
};

/**
 * Cancels one booked item at Nuitee and records the refund. Errors are stored on the item, not thrown.
 * @param options - The client (null when Nuitee isn't set up) and the item.
 */
export const cancelTripItem = async (options: { nuitee: NuiteeClient | null; itemId: number }) => {
  const [row] = await db
    .select({ item: tripBookingItemSchema, mode: tripBookingSchema.mode })
    .from(tripBookingItemSchema)
    .innerJoin(tripBookingSchema, eq(tripBookingItemSchema.tripId, tripBookingSchema.id))
    .where(eq(tripBookingItemSchema.id, options.itemId));

  if (!row?.item.bookingId || row.item.status !== 'booked') {
    return;
  }

  if (options.nuitee?.state !== row.mode) {
    // A sandbox booking can't be cancelled with the live key, nor the other way round.
    await updateItem(row.item.id, {
      error: `The hub isn't on ${row.mode} Nuitee Connect any more`,
    });

    return;
  }

  try {
    const cancellation =
      row.item.kind === 'flight'
        ? await options.nuitee.cancelFlight(row.item.bookingId)
        : { ...(await options.nuitee.cancelHotel(row.item.bookingId)), pending: false };
    await updateItem(row.item.id, {
      status: cancellation.pending ? 'cancel_pending' : 'cancelled',
      supplierStatus: cancellation.status,
      refundCents: cancellation.refund === undefined ? null : toCents(cancellation.refund),
      error: null,
    });
  } catch (error) {
    logger.error('Cancellation failed', { itemId: row.item.id, error: describeError(error) });
    await updateItem(row.item.id, { error: describeError(error) });
  }
};

/**
 * Groups items under their trips.
 * @param trips - The trips.
 * @returns The trips, each with its items.
 */
const withItems = async (trips: (typeof tripBookingSchema.$inferSelect)[]) => {
  const items =
    trips.length === 0
      ? []
      : await db
          .select()
          .from(tripBookingItemSchema)
          .where(
            inArray(
              tripBookingItemSchema.tripId,
              trips.map((trip) => trip.id),
            ),
          )
          .orderBy(tripBookingItemSchema.id);

  return trips.map((trip) => ({ ...trip, items: items.filter((item) => item.tripId === trip.id) }));
};

/**
 * Lists the latest trips booked from the hub.
 * @returns Up to 50 trips, newest first, with their items.
 */
export const listTrips = async () =>
  await withItems(
    await db.select().from(tripBookingSchema).orderBy(desc(tripBookingSchema.id)).limit(50),
  );

/**
 * Reads one trip.
 * @param tripId - The trip.
 * @returns The trip with its items, or undefined.
 */
export const getTrip = async (tripId: number) => {
  const trips = await withItems(
    await db.select().from(tripBookingSchema).where(eq(tripBookingSchema.id, tripId)),
  );

  return trips.at(0);
};
