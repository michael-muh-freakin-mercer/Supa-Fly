import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubNuitee } from './NuiteeStub';
import { bookTrip } from './TripBooking';

// The app's database, swapped for an in-memory Postgres. It is PGlite, not node-postgres, so the typed
// `import('./DB')` form can't describe it.
// oxlint-disable-next-line vitest/prefer-import-in-mock
vi.mock('./DB', async () => {
  const { createTestDb } = await import('./TestDb');

  return { db: await createTestDb() };
});

describe('TripBooking', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe(bookTrip, () => {
    it('books the flight and the hotel on the account card', async () => {
      const { nuitee, requests } = stubNuitee({
        'POST /flights/prebooks': {
          data: { prebookId: 'flight-prebook', price: 400, currency: 'USD' },
        },
        'POST /rates/prebook': {
          data: {
            prebookId: 'hotel-prebook',
            hotelId: 'lp1',
            checkin: '2027-03-12',
            checkout: '2027-03-15',
            price: 300,
            currency: 'USD',
          },
        },
        'POST /flights/bookings': {
          data: { booking: { bookingId: 'flight-booking', status: 'CONFIRMED' } },
        },
        'POST /rates/book': { data: { bookingId: 'hotel-booking', status: 'CONFIRMED' } },
      });
      const result = await bookTrip({
        nuitee,
        userId: 'admin',
        input: {
          reference: crypto.randomUUID(),
          mode: 'sandbox',
          confirm: 'on',
          email: 'ada@example.com',
          phoneCountryCode: '1',
          phoneNumber: '6155550100',
          travelers: [
            {
              firstName: 'Ada',
              lastName: 'Lovelace',
              birthday: '1990-12-10',
              gender: 'F',
              nationality: 'US',
            },
          ],
          flight: {
            offerId: 'flight-offer',
            total: 400,
            currency: 'USD',
            summary: 'BNA ⇄ AUS',
            startDate: '2027-03-12',
            endDate: '2027-03-15',
          },
          hotel: {
            offerId: 'hotel-offer',
            total: 300,
            currency: 'USD',
            commission: undefined,
            summary: 'Hotel Test',
            checkin: '2027-03-12',
            checkout: '2027-03-15',
          },
        },
      });
      const bookings = requests.filter((request) =>
        ['POST /flights/bookings', 'POST /rates/book'].includes(request.endpoint),
      );

      expect(result.outcome).toBe('booked');
      expect(bookings.map((request) => request.body)).toMatchObject([
        { payment: { method: 'ACC_CREDIT_CARD' } },
        { payment: { method: 'ACC_CREDIT_CARD' } },
      ]);
    });
  });
});
