import { describe, expect, it } from 'vitest';
import { findDestination } from '@/data/Destinations';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

const vegas = findDestination('vegas');

/**
 * Searches the sandbox trip's flights.
 * @returns The flight offers.
 */
const searchTripFlights = async () =>
  await requireSandbox().searchFlights({
    origin: sandboxTrip.from,
    destination: sandboxTrip.to,
    departureDate: sandboxTrip.depart,
    returnDate: sandboxTrip.return,
    adults: 1,
  });

/**
 * Searches Las Vegas hotels the way a trip build does: an AI search near the place's center.
 * @returns The hotel offers.
 */
const searchTripHotels = async () =>
  await requireSandbox().searchHotels({
    where: {
      aiSearch: 'Comfortable hotel with a pool',
      latitude: vegas?.lat ?? 36.17,
      longitude: vegas?.lon ?? -115.14,
      radiusMeters: 25_000,
    },
    checkin: sandboxTrip.depart,
    checkout: sandboxTrip.return,
    adults: 1,
    marginPercent: 20,
    refundableOnly: true,
  });

// The site's path through Nuitee: each leg prebooked for the Payment SDK, so the traveler pays it on the site.
// Nothing is paid or booked here; `test:sandbox:book` does that.
describe.runIf(isSandbox)('Site payment in the sandbox', () => {
  it('finds a Nuitee Air round trip from Nashville to Las Vegas', async () => {
    const { offers } = await searchTripFlights();

    expect(sandboxTrip.pickFlight(offers).inbound?.to).toBe(sandboxTrip.from);
  });

  it('finds hotel offers with an AI search near the place', async () => {
    const { offers } = await searchTripHotels();

    expect(offers.length).toBeGreaterThan(0);
    expect(offers[0]?.total).toBeGreaterThan(0);
  });

  it('prebooks the flight for the Payment SDK', async () => {
    const nuitee = requireSandbox();
    const { offers } = await searchTripFlights();
    const flight = sandboxTrip.pickFlight(offers);
    await nuitee.verifyFlight(flight.offerId);
    const hold = await nuitee.prebookFlight({
      offerId: flight.offerId,
      contact: sandboxTrip.contact,
      passengers: [sandboxTrip.passenger],
      usePaymentSdk: true,
    });

    expect([hold.transactionId, hold.secretKey].every(Boolean)).toBeTruthy();
  });

  it('prebooks the hotel for the Payment SDK', async () => {
    const { offers } = await searchTripHotels();
    const hold = await sandboxTrip.prebookFirstHotel(requireSandbox(), offers, {
      usePaymentSdk: true,
    });

    expect([hold.transactionId, hold.secretKey].every(Boolean)).toBeTruthy();
  });
});
