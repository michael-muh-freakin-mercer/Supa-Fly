import type { NuiteeClient } from '@/libs/NuiteeConnect';
import { getNuitee } from '@/libs/NuiteeConnect';
import type { FlightOffer, HotelOffer } from '@/utils/NuiteeConnect';
import { NuiteeError } from '@/utils/NuiteeConnect';

const nuitee = getNuitee();

/**
 * Whether the hub is on a sandbox key. The sandbox tests never run on a live key.
 */
export const isSandbox = nuitee?.state === 'sandbox';

/**
 * Returns the sandbox client.
 * @returns The client.
 * @throws {Error} When the hub isn't on a sandbox key.
 */
export const requireSandbox = () => {
  if (nuitee?.state !== 'sandbox') {
    throw new Error(
      'The sandbox tests need LITEAPI_SANDBOX_KEY and must not run with LITEAPI_LIVE',
    );
  }

  return nuitee;
};

/**
 * Formats the date a number of days from today, as Nuitee takes it.
 * @param days - Days from today.
 * @returns The date as YYYY-MM-DD.
 */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// Nuitee rejects placeholder names such as "Test" (error 43002), so the traveler is made up but plausible.
const traveler = { firstName: 'Avery', lastName: 'Lindqvist', email: 'sandbox@spintrip.fly' };

/**
 * The trip the sandbox tests search and book. Las Vegas has hotel rooms in the sandbox when Miami and New York
 * have none, and Nuitee's test airline, Nuitee Air, is the carrier that books (SpinTrip docs/DECISIONS.md, D-004).
 */
export const sandboxTrip = {
  from: 'BNA',
  to: 'LAS',
  depart: daysFromNow(21),
  return: daysFromNow(24),
  // Hotel rates searched at a 0% margin refuse to prebook in the sandbox.
  hotelMargin: 10,
  traveler,
  contact: { ...traveler, phoneCountryCode: '1', phoneNumber: '6155550123' },
  passenger: {
    firstName: traveler.firstName,
    lastName: traveler.lastName,
    birthday: '1990-04-12',
    gender: 'F' as const,
    nationality: 'US',
  },

  /**
   * Finds the Nuitee Air offer, the carrier that books in the sandbox.
   * @param offers - The flight offers.
   * @returns The offer.
   * @throws {Error} When the search returned none.
   */
  pickFlight: (offers: FlightOffer[]) => {
    const offer = offers.find((item) => item.carrier.startsWith('Nuit'));

    if (!offer) {
      throw new Error('The sandbox returned no Nuitee Air offer');
    }

    return offer;
  },

  /**
   * Prebooks the first hotel that holds, down the list, since sandbox prebooks often fail.
   * @param client - The sandbox client.
   * @param offers - The hotel offers, best first.
   * @param options - Whether the traveler pays through the Payment SDK.
   * @returns The first hotel prebook that held, with its offer.
   * @throws {NuiteeError} When none of the first six hold.
   */
  prebookFirstHotel: async (
    client: NuiteeClient,
    offers: HotelOffer[],
    options?: { usePaymentSdk?: boolean },
  ) => {
    let lastError: unknown = new Error('no hotel offers');

    for (const offer of offers.slice(0, 6)) {
      try {
        // One at a time: a later hotel is only worth trying if this one failed.
        // oxlint-disable-next-line no-await-in-loop
        const hold = await client.prebookHotel(offer.offerId, options);

        return {
          ...hold,
          offerId: offer.offerId,
          hotelName: offer.name,
        };
      } catch (error) {
        if (!(error instanceof NuiteeError)) {
          throw error;
        }

        lastError = error;
      }
    }

    throw lastError;
  },
};
