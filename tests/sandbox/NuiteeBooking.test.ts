import { afterAll, describe, expect, it } from 'vitest';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

// Books for real in the sandbox, on Nuitee's hidden test card, then cancels both. Never runs on a live key.
// The steps run in order and share what they booked; afterAll cancels anything a failed step left behind.
describe.runIf(isSandbox)('Nuitee Connect sandbox booking', () => {
  const clientReference = `supa-fly-sandbox-${Date.now()}`;
  const trip = {
    flightPrebookId: '',
    hotelPrebookId: '',
    flightBookingId: '',
    hotelBookingId: '',
    cancelled: false,
  };

  afterAll(async () => {
    if (trip.cancelled) {
      return;
    }

    const nuitee = requireSandbox();
    await Promise.allSettled([
      trip.flightBookingId ? nuitee.cancelFlight(trip.flightBookingId) : undefined,
      trip.hotelBookingId ? nuitee.cancelHotel(trip.hotelBookingId) : undefined,
    ]);
  });

  it('prebooks a flight and a refundable hotel before booking either', async () => {
    // Both holds first: a booked flight is expensive to undo (SpinTrip docs/DECISIONS.md, D-004).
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
    const flight = sandboxTrip.pickFlight(flights.offers);
    await nuitee.verifyFlight(flight.offerId);
    const flightHold = await nuitee.prebookFlight({
      offerId: flight.offerId,
      contact: sandboxTrip.contact,
      passengers: [sandboxTrip.passenger],
    });
    const hotelHold = await sandboxTrip.prebookFirstHotel(nuitee, hotels.offers);
    trip.flightPrebookId = flightHold.prebookId;
    trip.hotelPrebookId = hotelHold.prebookId;

    expect(trip.flightPrebookId).not.toBe('');
    expect(trip.hotelPrebookId).not.toBe('');
  });

  it('books the flight and the hotel on the account card', async () => {
    const nuitee = requireSandbox();
    const flight = await nuitee.bookFlight(trip.flightPrebookId, {
      payment: { method: 'ACC_CREDIT_CARD' },
    });
    trip.flightBookingId = flight.bookingId;
    const hotel = await nuitee.bookHotel({
      prebookId: trip.hotelPrebookId,
      clientReference,
      holder: sandboxTrip.traveler,
      guests: [sandboxTrip.traveler],
      payment: { method: 'ACC_CREDIT_CARD' },
    });
    trip.hotelBookingId = hotel.bookingId;

    expect(flight.status).not.toBe('');
    expect(hotel.status).toBe('CONFIRMED');
  });

  it('finds both bookings by id and the hotel by client reference', async () => {
    const nuitee = requireSandbox();
    const [flight, hotel, byReference] = await Promise.all([
      nuitee.getFlightBooking(trip.flightBookingId),
      nuitee.getHotelBooking(trip.hotelBookingId),
      nuitee.findHotelBookings(clientReference),
    ]);

    expect(flight.bookingId).toBe(trip.flightBookingId);
    expect(hotel.bookingId).toBe(trip.hotelBookingId);
    expect(byReference.map((booking) => booking.bookingId)).toContain(trip.hotelBookingId);
  });

  it('quotes the flight cancellation, then cancels both', async () => {
    const nuitee = requireSandbox();
    const quotes = await nuitee.quoteFlightCancellation(trip.flightBookingId);
    const flight = await nuitee.cancelFlight(trip.flightBookingId);
    const hotel = await nuitee.cancelHotel(trip.hotelBookingId);
    trip.cancelled = true;

    expect(quotes.length).toBeGreaterThan(0);
    expect(flight.status).not.toBe('');
    expect(hotel.status).toBe('CANCELLED');
  });
});
