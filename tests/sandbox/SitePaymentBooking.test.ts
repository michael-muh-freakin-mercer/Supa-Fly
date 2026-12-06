import { afterAll, describe, expect, it } from 'vitest';
import { payWithTestCard } from './PaymentSdk';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

// Books the site's way in the sandbox: both legs prebooked for the Payment SDK, each paid with Stripe's test card,
// the hotel booked first and then the flight, each on its own transaction. Then cancels both. The steps run in order
// and share what they booked; afterAll cancels anything a failed step left behind.
describe.runIf(isSandbox)('Site payment booking in the sandbox', () => {
  const clientReference = `spintrip-sandbox-${Date.now()}`;
  const trip = {
    flight: { prebookId: '', transactionId: '', secretKey: '', bookingId: '' },
    hotel: { prebookId: '', transactionId: '', secretKey: '', bookingId: '' },
    cancelled: false,
  };

  afterAll(async () => {
    if (trip.cancelled) {
      return;
    }

    const nuitee = requireSandbox();
    await Promise.allSettled([
      trip.flight.bookingId ? nuitee.cancelFlight(trip.flight.bookingId) : undefined,
      trip.hotel.bookingId ? nuitee.cancelHotel(trip.hotel.bookingId) : undefined,
    ]);
  });

  it('prebooks the flight and the hotel for the Payment SDK', async () => {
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
        marginPercent: 20,
        refundableOnly: true,
      }),
    ]);
    const flight = sandboxTrip.pickFlight(flights.offers);
    await nuitee.verifyFlight(flight.offerId);
    const flightHold = await nuitee.prebookFlight({
      offerId: flight.offerId,
      contact: sandboxTrip.contact,
      passengers: [sandboxTrip.passenger],
      usePaymentSdk: true,
    });
    const hotelHold = await sandboxTrip.prebookFirstHotel(nuitee, hotels.offers, {
      usePaymentSdk: true,
    });
    trip.flight = {
      prebookId: flightHold.prebookId,
      transactionId: flightHold.transactionId ?? '',
      secretKey: flightHold.secretKey ?? '',
      bookingId: '',
    };
    trip.hotel = {
      prebookId: hotelHold.prebookId,
      transactionId: hotelHold.transactionId ?? '',
      secretKey: hotelHold.secretKey ?? '',
      bookingId: '',
    };

    expect([trip.flight.secretKey, trip.hotel.secretKey].every(Boolean)).toBeTruthy();
  });

  it('pays the hotel with the test card and books it', async () => {
    const paid = await payWithTestCard(trip.hotel.secretKey);
    const hotel = await requireSandbox().bookHotel({
      prebookId: trip.hotel.prebookId,
      clientReference,
      holder: sandboxTrip.traveler,
      guests: [sandboxTrip.traveler],
      payment: { method: 'TRANSACTION_ID', transactionId: trip.hotel.transactionId },
    });
    trip.hotel.bookingId = hotel.bookingId;

    expect([paid, hotel.status]).toStrictEqual(['succeeded', 'CONFIRMED']);
  });

  it('pays the flight with the test card and books it', async () => {
    const paid = await payWithTestCard(trip.flight.secretKey);
    const flight = await requireSandbox().bookFlight(trip.flight.prebookId, {
      payment: { method: 'TRANSACTION_ID', transactionId: trip.flight.transactionId },
    });
    trip.flight.bookingId = flight.bookingId;

    expect(paid).toBe('succeeded');
    expect(flight.bookingId).not.toBe('');
  });

  it('cancels both', async () => {
    const nuitee = requireSandbox();
    const flight = await nuitee.cancelFlight(trip.flight.bookingId);
    const hotel = await nuitee.cancelHotel(trip.hotel.bookingId);
    trip.cancelled = true;

    expect(flight.status).not.toBe('');
    expect(hotel.status).toBe('CANCELLED');
  });
});
