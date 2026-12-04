import { describe, expect, it } from 'vitest';
import { isSandbox, requireSandbox, sandboxTrip } from './SandboxTrip';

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
 * Searches the sandbox trip's hotels at the margin they will be sold at.
 * @param refundableOnly - Whether to keep only refundable rates.
 * @returns The hotel offers.
 */
const searchTripHotels = async (refundableOnly: boolean) =>
  await requireSandbox().searchHotels({
    where: { iataCode: sandboxTrip.to },
    checkin: sandboxTrip.depart,
    checkout: sandboxTrip.return,
    adults: 1,
    marginPercent: sandboxTrip.hotelMargin,
    refundableOnly,
  });

describe.runIf(isSandbox)('Nuitee Connect sandbox search', () => {
  it('finds round-trip flight offers with prices and both legs', async () => {
    const { offers } = await searchTripFlights();

    expect(offers.length).toBeGreaterThan(0);
    expect(offers[0]?.total).toBeGreaterThan(0);
    expect(offers[0]?.outbound.from).toBe(sandboxTrip.from);
    expect(offers[0]?.inbound?.to).toBe(sandboxTrip.from);
  });

  it('finds hotel offers with prices near the destination airport', async () => {
    const { offers } = await searchTripHotels(false);

    expect(offers.length).toBeGreaterThan(0);
    expect(offers[0]?.total).toBeGreaterThan(0);
    expect(offers[0]?.name).not.toBe('');
  });

  it('verifies and prebooks a flight without booking it', async () => {
    const nuitee = requireSandbox();
    const { offers } = await searchTripFlights();
    const flight = sandboxTrip.pickFlight(offers);
    const verified = await nuitee.verifyFlight(flight.offerId);
    const hold = await nuitee.prebookFlight({
      offerId: flight.offerId,
      contact: sandboxTrip.contact,
      passengers: [sandboxTrip.passenger],
    });

    expect(verified.total).toBeGreaterThan(0);
    expect(hold.prebookId).not.toBe('');
    expect(hold.paymentTypes).toContain('ACC_CREDIT_CARD');
  });

  it('prebooks a refundable hotel without booking it', async () => {
    const { offers } = await searchTripHotels(true);
    const hold = await sandboxTrip.prebookFirstHotel(requireSandbox(), offers);

    expect(hold.prebookId).not.toBe('');
    expect(hold.price).toBeGreaterThan(0);
    expect(hold.refundable).toBeTruthy();
  });
});
