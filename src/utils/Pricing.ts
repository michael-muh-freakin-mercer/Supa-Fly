import type { PayAtHotelFee } from './NuiteeConnect';
import { toCents } from './TripBooking';

/**
 * SpinTrip's margin on hotels, in percent. Every hotel rates search sends it: rates searched below the margin they
 * are sold at refuse to prebook (SpinTrip docs/DECISIONS.md, D-004 and D-008).
 */
export const HOTEL_MARGIN_PERCENT = 20;

/**
 * Flights are sold at cost (D-008).
 */
export const FLIGHT_MARGIN_PERCENT = 0;

/**
 * What a package costs, in cents, split the way the traveler pays it.
 */
export type AllInPrice = {
  totalCents: number;
  flightCents: number;
  hotelNowCents: number;
  atHotelCents: number;
  perPersonCents: number | undefined;
  hasUnpricedFee: boolean;
  currency: string;
};

/**
 * Adds up a package's all-in price: the flight total, the hotel total charged now and every hotel fee paid at the
 * hotel, such as a resort fee. The FTC fee rule requires this total, shown above any other price.
 * @param options - The flight and hotel totals, the hotel's pay-at-hotel fees, the travelers and the currency.
 * @returns The total and its parts in cents, the price per person for two or more, and whether a fee had no amount.
 */
export const allInPrice = (options: {
  flightTotal: number;
  hotelTotal: number;
  payAtHotel: PayAtHotelFee[];
  travelers: number;
  currency: string;
}): AllInPrice => {
  const priced = options.payAtHotel.filter(
    (fee) => fee.amount !== undefined && (fee.currency ?? options.currency) === options.currency,
  );
  const atHotelCents = priced.reduce((sum, fee) => sum + toCents(fee.amount ?? 0), 0);
  const flightCents = toCents(options.flightTotal);
  const hotelNowCents = toCents(options.hotelTotal);
  const totalCents = flightCents + hotelNowCents + atHotelCents;

  return {
    totalCents,
    flightCents,
    hotelNowCents,
    atHotelCents,
    perPersonCents: options.travelers > 1 ? Math.ceil(totalCents / options.travelers) : undefined,
    hasUnpricedFee: priced.length < options.payAtHotel.length,
    currency: options.currency,
  };
};

/**
 * Decides whether the traveler must confirm before paying. The Payment SDK charges what the prebook says, so a
 * higher price can't be absorbed: any leg that costs at least a cent more than quoted, or a hotel that isn't the one
 * quoted, needs a confirm. A lower price goes through.
 * @param options - The quoted and held price of each leg, in cents, and whether the hotel that held is another one.
 * @returns True when the traveler must see the new total and confirm it.
 */
export const needsPriceConfirm = (options: {
  quoted: { flightCents: number; hotelNowCents: number; atHotelCents: number };
  held: { flightCents: number; hotelNowCents: number; atHotelCents: number };
  hotelChanged: boolean;
}) =>
  options.hotelChanged ||
  options.held.flightCents > options.quoted.flightCents ||
  options.held.hotelNowCents > options.quoted.hotelNowCents ||
  options.held.atHotelCents > options.quoted.atHotelCents;
