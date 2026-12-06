import type { FareRule } from './NuiteeConnect';

/**
 * A hotel's cancellation terms in plain words: free until a deadline, refundable without a stated deadline, or not
 * refundable at all.
 */
export type HotelTerms =
  | { kind: 'free_cancel'; deadline: string }
  | { kind: 'refundable' }
  | { kind: 'non_refundable' };

/**
 * Reads a Nuitee cancel time, sent as `YYYY-MM-DD HH:mm:ss` in GMT.
 * @param cancelTime - The cancel time.
 * @returns The instant in milliseconds, or NaN when it can't be read.
 */
const readCancelTime = (cancelTime: string) => Date.parse(`${cancelTime.replace(' ', 'T')}Z`);

/**
 * Reads a hotel rate's cancellation terms. A refundable rate (`RFN`) cancels free until its earliest cancel time;
 * anything else is non-refundable.
 * @param options - Whether the rate is refundable and its cancel times, in GMT.
 * @returns The terms, with the deadline as an ISO instant.
 */
export const hotelTerms = (options: { refundable: boolean; cancelTimes: string[] }): HotelTerms => {
  if (!options.refundable) {
    return { kind: 'non_refundable' };
  }

  const times = options.cancelTimes.map(readCancelTime).filter((time) => Number.isFinite(time));

  return times.length === 0
    ? { kind: 'refundable' }
    : { kind: 'free_cancel', deadline: new Date(Math.min(...times)).toISOString() };
};

/**
 * A flight's terms in plain words. `refund` is `voucher` when the fare refunds only as a voucher.
 */
export type FlightTerms = {
  refund: FareRule | 'voucher';
  change: FareRule;
};

/**
 * Reads a fare's terms. Nuitee's `refundable` alone reads true on fares that refund only as a voucher, minus a fee,
 * so the fee flags and the summary decide (SpinTrip docs/DECISIONS.md, D-006).
 * @param fare - The fare's refund and change rules, as `readFareTerms` reads them.
 * @returns The terms.
 */
export const flightTerms = (fare: {
  refund: FareRule;
  change: FareRule;
  voucherOnly: boolean;
}): FlightTerms => ({
  refund: fare.refund !== 'none' && fare.voucherOnly ? 'voucher' : fare.refund,
  change: fare.change,
});
