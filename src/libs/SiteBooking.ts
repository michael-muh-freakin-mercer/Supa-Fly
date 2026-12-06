import { randomBytes } from 'node:crypto';
import { and, eq, inArray, lt } from 'drizzle-orm';
import { tripBookingItemSchema, tripBookingSchema, tripBuildSchema } from '@/models/Schema';
import { NuiteeError, PAYMENT_NOT_COMPLETED } from '@/utils/NuiteeConnect';
import { allInPrice, needsPriceConfirm } from '@/utils/Pricing';
import type { PackageHotel, SiteContact, SitePackage } from '@/utils/SitePackage';
import { toCents } from '@/utils/TripBooking';
import type { TravelerDetails } from '@/validations/TravelerValidation';
import { db } from './DB';
import { logger } from './Logger';
import type { NuiteeClient } from './NuiteeConnect';

export type SiteLeg = 'flight' | 'hotel';

type SiteTripRow = typeof tripBookingSchema.$inferSelect;
type SiteItem = typeof tripBookingItemSchema.$inferSelect;
type ItemUpdate = Partial<typeof tripBookingItemSchema.$inferInsert>;

export type SiteTrip = SiteTripRow & {
  details: SitePackage;
  contact: SiteContact;
  flight: SiteItem | undefined;
  hotel: SiteItem | undefined;
};

// A traveler who paid the hotel has this long to pay the flight before the hotel is cancelled.
const FLIGHT_PAY_WINDOW_MS = 30 * 60 * 1000;

// Holds nobody paid for are released after this long, and their secrets cleared.
const UNPAID_HOLD_MS = 60 * 60 * 1000;

/**
 * Makes a site trip reference: long and random, because it is all that opens the trip page.
 * @returns The reference.
 */
const newReference = () => randomBytes(18).toString('base64url');

/**
 * Describes an error for the record, without anything secret.
 * @param error - What a Nuitee call threw.
 * @returns A short description.
 */
const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Checks whether a Nuitee call failed with one of its own codes.
 * @param error - What the call threw.
 * @param code - The code, or `timeout`.
 * @returns True when it did.
 */
const failedWith = (error: unknown, code: number | 'timeout') =>
  error instanceof NuiteeError && error.code === code;

const updateItem = async (itemId: number, values: ItemUpdate) => {
  await db.update(tripBookingItemSchema).set(values).where(eq(tripBookingItemSchema.id, itemId));
};

const setTripStatus = async (tripId: number, siteStatus: SiteTripRow['siteStatus']) => {
  await db.update(tripBookingSchema).set({ siteStatus }).where(eq(tripBookingSchema.id, tripId));
};

/**
 * Reads a site trip with its two legs.
 * @param reference - The trip's reference.
 * @returns The trip, or undefined when no site trip has that reference.
 */
export const getSiteTrip = async (reference: string): Promise<SiteTrip | undefined> => {
  const [trip] = await db
    .select()
    .from(tripBookingSchema)
    .where(
      and(eq(tripBookingSchema.reference, reference), eq(tripBookingSchema.createdBy, 'site')),
    );

  if (!trip?.details || !trip.contact) {
    return undefined;
  }

  const items = await db
    .select()
    .from(tripBookingItemSchema)
    .where(eq(tripBookingItemSchema.tripId, trip.id));

  return {
    ...trip,
    details: trip.details,
    contact: trip.contact,
    flight: items.find((item) => item.kind === 'flight'),
    hotel: items.find((item) => item.kind === 'hotel'),
  };
};

/**
 * Reads one package of a finished build or pick pricing.
 * @param buildId - The build.
 * @param index - The package's place in the list.
 * @returns The package, or undefined.
 */
export const getPackage = async (buildId: string, index: number) => {
  const [build] = await db
    .select({ result: tripBuildSchema.result })
    .from(tripBuildSchema)
    .where(eq(tripBuildSchema.id, buildId));

  return build?.result?.packages[index];
};

export type FlightHoldResult =
  | { outcome: 'held'; reference: string }
  | { outcome: 'gone' }
  | { outcome: 'refused'; reason: 'names' | 'unavailable' };

/**
 * Creates a site trip for a package and holds its flight with the Payment SDK. The prebook's transaction and secret
 * are saved the moment they arrive. Birthdays and genders go to the airline and aren't kept.
 * @param options - The client, the build and package, and the validated traveler details.
 * @returns The trip's reference, or why the flight didn't hold.
 */
export const holdFlight = async (options: {
  nuitee: NuiteeClient;
  buildId: string;
  index: number;
  traveler: TravelerDetails;
}): Promise<FlightHoldResult> => {
  const pkg = await getPackage(options.buildId, options.index);

  if (!pkg) {
    return { outcome: 'gone' };
  }

  const { traveler } = options;
  const [lead] = traveler.travelers;
  const contact: SiteContact = {
    travelers: traveler.travelers.map((person) => ({
      firstName: person.firstName,
      lastName: person.lastName,
    })),
    email: traveler.email,
    phoneNumber: traveler.phoneNumber,
    state: traveler.state,
  };
  const reference = newReference();
  const [trip] = await db
    .insert(tripBookingSchema)
    .values({
      reference,
      mode: options.nuitee.state,
      travelerName: `${lead?.firstName ?? ''} ${lead?.lastName ?? ''}`.trim(),
      travelerEmail: traveler.email,
      createdBy: 'site',
      siteStatus: 'holding',
      details: pkg,
      contact,
    })
    .returning({ id: tripBookingSchema.id });

  if (!trip) {
    return { outcome: 'gone' };
  }

  try {
    const hold = await options.nuitee.prebookFlight({
      offerId: pkg.flight.offerId,
      usePaymentSdk: true,
      sessionId: pkg.sessionId,
      contact: {
        firstName: lead?.firstName ?? '',
        lastName: lead?.lastName ?? '',
        email: traveler.email,
        phoneCountryCode: '1',
        phoneNumber: traveler.phoneNumber,
      },
      passengers: traveler.travelers.map((person) => ({ ...person, nationality: 'US' })),
    });

    if (!hold.transactionId || !hold.secretKey) {
      // Without the SDK's ids the traveler can't pay, and the leg must never book on the account card.
      throw new Error('The flight prebook came back without Payment SDK ids');
    }

    const expiresAt = hold.holdExpiresAt ?? pkg.flight.expiresAt;
    await db.insert(tripBookingItemSchema).values({
      tripId: trip.id,
      kind: 'flight',
      status: 'held',
      summary: `${pkg.origin} ⇄ ${pkg.place.airport} · ${pkg.flight.carrier}`,
      startDate: pkg.checkin,
      endDate: pkg.checkout,
      totalCents: toCents(hold.price),
      currency: hold.currency,
      prebookId: hold.prebookId,
      transactionId: hold.transactionId,
      secretKey: hold.secretKey,
      holdExpiresAt: expiresAt ? new Date(expiresAt) : null,
      // The airline's record locator comes with the hold; it finds the booking after a timeout.
      confirmation: hold.airlinePnrs.map((pnr) => pnr.pnr).join(', ') || null,
    });

    return { outcome: 'held', reference };
  } catch (error) {
    logger.error('Site flight hold failed', { tripId: trip.id, error: describeError(error) });
    await setTripStatus(trip.id, 'released');

    // 43002 is Nuitee's prebook validation error; placeholder names are its usual cause.
    return { outcome: 'refused', reason: failedWith(error, 43_002) ? 'names' : 'unavailable' };
  }
};

export type HotelHoldResult =
  | { outcome: 'held' | 'confirm_price'; hotelName: string }
  | { outcome: 'none' };

/**
 * Prebooks one hotel offer with the Payment SDK. A prebook without the SDK's ids counts as failed: the traveler
 * couldn't pay it, and the leg must never book on the account card.
 * @param nuitee - The client.
 * @param offerId - The offer.
 * @returns The hold, or null when the room is gone or the hold has no SDK ids.
 */
const tryHotelHold = async (nuitee: NuiteeClient, offerId: string) => {
  try {
    const hold = await nuitee.prebookHotel(offerId, { usePaymentSdk: true });

    if (!hold.transactionId || !hold.secretKey) {
      logger.error('Site hotel hold came back without Payment SDK ids, trying the next hotel', {
        prebookId: hold.prebookId,
      });

      return null;
    }

    return hold;
  } catch (error) {
    logger.info('Site hotel hold failed, trying the next hotel', { error: describeError(error) });

    return null;
  }
};

/**
 * Reads where a trip's hotel hold stands, for a second request that arrives after the first held it.
 * @param reference - The trip's reference.
 * @returns The hotel held, or none.
 */
const currentHotelHold = async (reference: string): Promise<HotelHoldResult> => {
  const trip = await getSiteTrip(reference);

  if (!trip?.hotel) {
    return { outcome: 'none' };
  }

  return {
    outcome: trip.siteStatus === 'confirm_price' ? 'confirm_price' : 'held',
    hotelName: trip.hotel.summary,
  };
};

/**
 * Tries to hold one hotel of a package and saves the hold. A higher total, a hotel other than the first or changed
 * terms need the traveler's confirm.
 * @param options - The client, the trip with its held flight, the hotel and its place in the package's list.
 * @returns Where the hold stands, or null when the hotel didn't hold.
 */
const holdOneHotel = async (options: {
  nuitee: NuiteeClient;
  trip: SiteTrip & { flight: SiteItem };
  hotel: PackageHotel;
  position: number;
}): Promise<HotelHoldResult | null> => {
  const { trip, hotel } = options;
  const hold = await tryHotelHold(options.nuitee, hotel.offerId);

  if (!hold) {
    return null;
  }

  const inserted = await db
    .insert(tripBookingItemSchema)
    .values({
      tripId: trip.id,
      kind: 'hotel',
      status: 'held',
      summary: hotel.name,
      startDate: hold.checkin,
      endDate: hold.checkout,
      totalCents: toCents(hold.price),
      currency: hold.currency,
      commissionCents: hold.commission === undefined ? null : toCents(hold.commission),
      prebookId: hold.prebookId,
      transactionId: hold.transactionId,
      secretKey: hold.secretKey,
      payAtHotel: hold.payAtHotel,
    })
    .onConflictDoNothing()
    .returning({ id: tripBookingItemSchema.id });

  if (inserted.length === 0) {
    // Another request held a hotel first; this hold lapses on its own.
    return await currentHotelHold(trip.reference);
  }

  const held = allInPrice({
    flightTotal: trip.flight.totalCents / 100,
    hotelTotal: hold.price,
    payAtHotel: hold.payAtHotel,
    travelers: trip.details.adults,
    currency: hold.currency,
  });
  const confirm = needsPriceConfirm({
    quoted: trip.details.price,
    held,
    hotelChanged: options.position > 0 || hold.termsChanged,
  });
  const heldHotel = {
    ...hotel,
    total: hold.price,
    currency: hold.currency,
    payAtHotel: hold.payAtHotel,
    refundable: hold.refundable,
    cancelTimes: hold.cancelTimes,
    roomName: hold.roomName ?? hotel.roomName,
    board: hold.board ?? hotel.board,
  };
  await db
    .update(tripBookingSchema)
    .set({
      siteStatus: confirm ? 'confirm_price' : 'held',
      details: { ...trip.details, heldHotel },
    })
    .where(eq(tripBookingSchema.id, trip.id));

  return { outcome: confirm ? 'confirm_price' : 'held', hotelName: hotel.name };
};

/**
 * Holds a hotel for a trip whose flight is held: the package's hotel, then the next ones from the same search until
 * one holds. The prebook's transaction and secret are saved the moment they arrive.
 * @param options - The client and the trip's reference.
 * @returns The hotel held and whether it needs a confirm, or that none held.
 */
export const holdHotel = async (options: {
  nuitee: NuiteeClient;
  reference: string;
}): Promise<HotelHoldResult> => {
  const trip = await getSiteTrip(options.reference);

  if (!trip?.flight || trip.hotel || trip.siteStatus !== 'holding') {
    return await currentHotelHold(options.reference);
  }

  for (const [position, hotel] of trip.details.hotels.entries()) {
    // One hotel at a time, in the package's order: the first that holds is the one the traveler gets.
    // oxlint-disable-next-line no-await-in-loop
    const result = await holdOneHotel({
      nuitee: options.nuitee,
      trip: { ...trip, flight: trip.flight },
      hotel,
      position,
    });

    if (result) {
      return result;
    }
  }

  await setTripStatus(trip.id, 'released');

  return { outcome: 'none' };
};

/**
 * Accepts a held trip's new total or hotel.
 * @param reference - The trip's reference.
 */
export const confirmPrice = async (reference: string) => {
  await db
    .update(tripBookingSchema)
    .set({ siteStatus: 'held' })
    .where(
      and(
        eq(tripBookingSchema.reference, reference),
        eq(tripBookingSchema.siteStatus, 'confirm_price'),
      ),
    );
};

/**
 * Records that the traveler paid a leg through the Payment SDK, from the page the SDK returns to. Nuitee checks the
 * payment again when the leg books, so a leg marked paid without a payment goes back to held.
 * @param options - The trip and the leg.
 */
const markPaid = async (options: { tripId: number; leg: SiteLeg }) => {
  await db
    .update(tripBookingItemSchema)
    .set({ status: 'paid', paidAt: new Date() })
    .where(
      and(
        eq(tripBookingItemSchema.tripId, options.tripId),
        eq(tripBookingItemSchema.kind, options.leg),
        eq(tripBookingItemSchema.status, 'held'),
      ),
    );
  await db
    .update(tripBookingSchema)
    .set({ siteStatus: 'paying' })
    .where(and(eq(tripBookingSchema.id, options.tripId), eq(tripBookingSchema.siteStatus, 'held')));
};

/**
 * Moves a paid leg to `booking`, so only one request sends the booking.
 * @param itemId - The leg.
 * @returns True when this request claimed it.
 */
const claimLeg = async (itemId: number) => {
  const claimed = await db
    .update(tripBookingItemSchema)
    .set({ status: 'booking' })
    .where(and(eq(tripBookingItemSchema.id, itemId), eq(tripBookingItemSchema.status, 'paid')))
    .returning({ id: tripBookingItemSchema.id });

  return claimed.length > 0;
};

/**
 * Fails a claimed leg that has no Payment SDK transaction, without calling Nuitee: a site leg never books on the
 * account card.
 * @param tripId - The trip.
 * @param item - The leg.
 */
const failWithoutTransaction = async (tripId: number, item: SiteItem) => {
  logger.error('Site leg has no Payment SDK transaction, so it was not booked', {
    tripId,
    leg: item.kind,
  });
  await updateItem(item.id, {
    status: 'failed',
    error: 'No Payment SDK transaction to book with',
    secretKey: null,
  });
};

/**
 * Books a claimed hotel leg on the traveler's SDK transaction. On a timeout it looks the booking up by the trip's
 * reference before calling it `unknown`.
 * @param nuitee - The client.
 * @param trip - The trip, with its hotel leg.
 */
const sendHotelBooking = async (nuitee: NuiteeClient, trip: SiteTrip & { hotel: SiteItem }) => {
  const { transactionId } = trip.hotel;

  if (!transactionId) {
    await failWithoutTransaction(trip.id, trip.hotel);

    return;
  }

  const [lead] = trip.contact.travelers;
  const holder = {
    firstName: lead?.firstName ?? '',
    lastName: lead?.lastName ?? '',
    email: trip.contact.email,
  };

  try {
    const booking = await nuitee.bookHotel({
      prebookId: trip.hotel.prebookId,
      clientReference: trip.reference,
      holder,
      guests: [holder],
      payment: { method: 'TRANSACTION_ID', transactionId },
    });
    await updateItem(trip.hotel.id, {
      status: 'booked',
      bookingId: booking.bookingId,
      supplierStatus: booking.status,
      confirmation: booking.hotelConfirmationCode ?? null,
      secretKey: null,
      error: null,
    });
  } catch (error) {
    logger.error('Site hotel booking failed', { tripId: trip.id, error: describeError(error) });

    if (failedWith(error, PAYMENT_NOT_COMPLETED)) {
      await updateItem(trip.hotel.id, { status: 'held', paidAt: null });

      return;
    }

    const [found] = failedWith(error, 'timeout')
      ? await nuitee.findHotelBookings(trip.reference).catch(() => [])
      : [];
    await updateItem(
      trip.hotel.id,
      found
        ? {
            status: 'booked',
            bookingId: found.bookingId,
            supplierStatus: found.status,
            secretKey: null,
          }
        : {
            status: failedWith(error, 'timeout') ? 'unknown' : 'failed',
            error: describeError(error),
          },
    );
  }
};

/**
 * Books a claimed flight leg on the traveler's SDK transaction. On a timeout it looks the booking up by the airline
 * PNR and the lead traveler's last name before calling it `unknown`.
 * @param nuitee - The client.
 * @param trip - The trip, with its flight leg.
 */
const sendFlightBooking = async (nuitee: NuiteeClient, trip: SiteTrip & { flight: SiteItem }) => {
  const { transactionId } = trip.flight;

  if (!transactionId) {
    await failWithoutTransaction(trip.id, trip.flight);

    return;
  }

  try {
    const booking = await nuitee.bookFlight(trip.flight.prebookId, {
      payment: { method: 'TRANSACTION_ID', transactionId },
      sessionId: trip.details.sessionId,
    });
    await updateItem(trip.flight.id, {
      status: 'booked',
      bookingId: booking.bookingId,
      supplierStatus: booking.status,
      confirmation: booking.airlinePnrs.join(', ') || trip.flight.confirmation,
      secretKey: null,
      error: null,
    });
  } catch (error) {
    logger.error('Site flight booking failed', { tripId: trip.id, error: describeError(error) });

    if (failedWith(error, PAYMENT_NOT_COMPLETED)) {
      await updateItem(trip.flight.id, { status: 'held', paidAt: null });

      return;
    }

    const pnr = trip.flight.confirmation?.split(', ')[0];
    const lastName = trip.contact.travelers[0]?.lastName;
    const [found] =
      failedWith(error, 'timeout') && pnr && lastName
        ? await nuitee.findFlightBookings({ airlinePnr: pnr, lastName }).catch(() => [])
        : [];
    await updateItem(
      trip.flight.id,
      found
        ? {
            status: 'booked',
            bookingId: found.bookingId,
            supplierStatus: found.status,
            secretKey: null,
          }
        : {
            status: failedWith(error, 'timeout') ? 'unknown' : 'failed',
            error: describeError(error),
            secretKey: null,
          },
    );
  }
};

/**
 * Cancels a booked hotel and records Nuitee's refund. Used when the flight can't follow it.
 * @param nuitee - The client.
 * @param hotel - The hotel leg.
 * @returns True when Nuitee cancelled it.
 */
const cancelHotelLeg = async (nuitee: NuiteeClient, hotel: SiteItem) => {
  if (!hotel.bookingId) {
    return false;
  }

  try {
    const cancellation = await nuitee.cancelHotel(hotel.bookingId);
    await updateItem(hotel.id, {
      status: 'cancelled',
      supplierStatus: cancellation.status,
      refundCents: cancellation.refund === undefined ? null : toCents(cancellation.refund),
      secretKey: null,
    });

    return true;
  } catch (error) {
    logger.error('Site hotel cancellation failed', {
      itemId: hotel.id,
      error: describeError(error),
    });
    await updateItem(hotel.id, { error: describeError(error) });

    return false;
  }
};

/**
 * Works out where a site trip stands after a leg moved, and cleans up a half-booked trip: when the flight failed
 * after the hotel booked, the hotel is cancelled and the trip flagged for an admin.
 * @param nuitee - The client.
 * @param reference - The trip's reference.
 */
const settleTrip = async (nuitee: NuiteeClient, reference: string) => {
  const trip = await getSiteTrip(reference);

  if (!trip?.flight || !trip.hotel) {
    return;
  }

  if (trip.flight.status === 'booked' && trip.hotel.status === 'booked') {
    await setTripStatus(trip.id, 'booked');

    return;
  }

  if (trip.flight.status === 'failed' && trip.hotel.status === 'booked') {
    await cancelHotelLeg(nuitee, trip.hotel);
    logger.error('Site trip half booked: the flight failed after the hotel booked', {
      tripId: trip.id,
    });
    await setTripStatus(trip.id, 'needs_attention');

    return;
  }

  if (
    [trip.flight.status, trip.hotel.status].some(
      (status) => status === 'unknown' || status === 'failed',
    )
  ) {
    await setTripStatus(trip.id, 'needs_attention');

    return;
  }

  if (trip.flight.status === 'held' && trip.hotel.status === 'held') {
    // Nuitee said the payment didn't go through: the trip is back to waiting for the card.
    await setTripStatus(trip.id, 'held');
  }
};

/**
 * Books one leg of a site trip after the traveler paid it. Safe to run twice: only the request that moves the leg
 * from `paid` to `booking` sends the booking, and a timeout looks the booking up instead of sending it again.
 * @param options - The client, the trip's reference and the leg.
 * @returns The trip as it stands afterwards.
 */
export const bookLeg = async (options: {
  nuitee: NuiteeClient;
  reference: string;
  leg: SiteLeg;
}) => {
  const trip = await getSiteTrip(options.reference);
  const item = trip?.[options.leg];

  if (!trip || !item || (trip.siteStatus !== 'held' && trip.siteStatus !== 'paying')) {
    return trip;
  }

  // The hotel goes first: the flight form only shows once the hotel is booked.
  const inOrder = options.leg === 'hotel' || trip.hotel?.status === 'booked';

  if (item.status === 'held' && inOrder) {
    await markPaid({ tripId: trip.id, leg: options.leg });
  }

  if (await claimLeg(item.id)) {
    await (options.leg === 'hotel'
      ? sendHotelBooking(options.nuitee, { ...trip, hotel: item })
      : sendFlightBooking(options.nuitee, { ...trip, flight: item }));
    await settleTrip(options.nuitee, options.reference);
  }

  return await getSiteTrip(options.reference);
};

/**
 * Moves a booked hotel to `cancelling`, so only one run cancels it: scheduled runs can repeat or overlap.
 * @param itemId - The hotel leg.
 * @returns True when this run claimed it.
 */
const claimCancel = async (itemId: number) => {
  const claimed = await db
    .update(tripBookingItemSchema)
    .set({ status: 'cancelling' })
    .where(and(eq(tripBookingItemSchema.id, itemId), eq(tripBookingItemSchema.status, 'booked')))
    .returning({ id: tripBookingItemSchema.id });

  return claimed.length > 0;
};

/**
 * Cancels a site trip's booked hotel when its flight was never paid and the flight hold lapsed or 30 minutes passed
 * since the hotel was paid, whichever comes first. Safe to run twice: only the run that claims the hotel cancels it.
 * @param nuitee - The client.
 * @param options - The trip's reference and the time to judge by.
 * @returns True when the trip was cancelled.
 */
const expireUnpaidFlight = async (
  nuitee: NuiteeClient,
  options: { reference: string; now: Date },
) => {
  const trip = await getSiteTrip(options.reference);
  const flight = trip?.flight;
  const hotel = trip?.hotel;

  if (!trip || flight?.status !== 'held' || hotel?.status !== 'booked' || !hotel.paidAt) {
    return false;
  }

  const holdLapsed = flight.holdExpiresAt ? flight.holdExpiresAt <= options.now : false;
  const windowShut = options.now.getTime() - hotel.paidAt.getTime() >= FLIGHT_PAY_WINDOW_MS;

  if (!holdLapsed && !windowShut) {
    return false;
  }

  if (!(await claimCancel(hotel.id))) {
    return false;
  }

  const done = await cancelHotelLeg(nuitee, hotel);

  if (!done) {
    // Nuitee didn't cancel it, so it stays booked for an admin to look at.
    await updateItem(hotel.id, { status: 'booked' });
  }

  await updateItem(flight.id, { status: 'not_booked', secretKey: null });
  await setTripStatus(trip.id, done ? 'cancelled' : 'needs_attention');

  return true;
};

/**
 * Cleans up site trips nobody finished, every 15 minutes (Vercel Schedule). A booked hotel whose flight was never
 * paid is cancelled.
 * Holds nobody paid for are released after an hour, and their secrets cleared.
 * @param nuitee - The client.
 * @param now - The time to judge by.
 * @returns How many trips were cancelled and released.
 */
export const expireHolds = async (nuitee: NuiteeClient, now = new Date()) => {
  const paying = await db
    .select({ reference: tripBookingSchema.reference })
    .from(tripBookingSchema)
    .where(
      and(
        eq(tripBookingSchema.createdBy, 'site'),
        eq(tripBookingSchema.siteStatus, 'paying'),
        eq(tripBookingSchema.mode, nuitee.state),
      ),
    );
  let cancelled = 0;

  for (const { reference } of paying) {
    // One trip at a time, to keep Nuitee's rate limit.
    // oxlint-disable-next-line no-await-in-loop
    if (await expireUnpaidFlight(nuitee, { reference, now })) {
      cancelled += 1;
    }
  }

  const stale = await db
    .update(tripBookingSchema)
    .set({ siteStatus: 'released' })
    .where(
      and(
        eq(tripBookingSchema.createdBy, 'site'),
        inArray(tripBookingSchema.siteStatus, ['holding', 'confirm_price', 'held']),
        lt(tripBookingSchema.createdAt, new Date(now.getTime() - UNPAID_HOLD_MS)),
      ),
    )
    .returning({ id: tripBookingSchema.id });
  const releasedIds = stale.map((trip) => trip.id);

  if (releasedIds.length > 0) {
    await db
      .update(tripBookingItemSchema)
      .set({ secretKey: null, status: 'not_booked' })
      .where(
        and(
          inArray(tripBookingItemSchema.tripId, releasedIds),
          eq(tripBookingItemSchema.status, 'held'),
        ),
      );
  }

  return { cancelled, released: releasedIds.length };
};

/**
 * Reads the site trips behind a list of references, skipping any that were released before anything was paid.
 * @param references - The references, as this browser saved them.
 * @returns The trips, in the same order.
 */
export const listSiteTrips = async (references: string[]) => {
  if (references.length === 0) {
    return [];
  }

  const trips = await db
    .select({
      reference: tripBookingSchema.reference,
      siteStatus: tripBookingSchema.siteStatus,
      details: tripBookingSchema.details,
    })
    .from(tripBookingSchema)
    .where(
      and(
        eq(tripBookingSchema.createdBy, 'site'),
        inArray(tripBookingSchema.reference, references),
      ),
    );

  return references.flatMap((reference) => {
    const trip = trips.find((row) => row.reference === reference);

    return trip?.details && trip.siteStatus && trip.siteStatus !== 'released'
      ? [{ reference, siteStatus: trip.siteStatus, details: trip.details }]
      : [];
  });
};
