import { describe, expect, it } from 'vitest';
import type { FlightLeg, FlightOffer } from './NuiteeConnect';
import type { PackageHotel } from './SitePackage';
import { chooseHotel, flightFits, hotelFits } from './TripFit';

const leg = (overrides: Partial<FlightLeg>): FlightLeg => ({
  from: 'BNA',
  to: 'AUS',
  departAt: '2027-03-12T09:00:00',
  arriveAt: '2027-03-12T11:00:00',
  stops: 0,
  minutes: 120,
  flights: ['ND 100'],
  ...overrides,
});

const offer = (outbound: Partial<FlightLeg>, inbound: Partial<FlightLeg>): FlightOffer => ({
  offerId: 'offer',
  expiresAt: undefined,
  carrier: 'Nuitée Air',
  total: 400,
  currency: 'USD',
  base: undefined,
  taxes: undefined,
  outbound: leg(outbound),
  inbound: leg({
    from: 'AUS',
    to: 'BNA',
    departAt: '2027-03-15T13:00:00',
    arriveAt: '2027-03-15T15:00:00',
    ...inbound,
  }),
  refund: 'none',
  change: 'none',
  voucherOnly: false,
  feeNotes: [],
  fareFamily: undefined,
  hasCarryOnBag: true,
  hasCheckedBag: false,
});

const rules = {
  checkin: '2027-03-12',
  checkout: '2027-03-15',
  clock: 'either',
  stops: 'one_stop',
  maxFlightHours: 4,
  redEyes: 'no',
} as const;

const hotel = (hotelId: string, total: number): PackageHotel => ({
  hotelId,
  offerId: `${hotelId}-offer`,
  name: hotelId,
  stars: 4,
  rating: 8.5,
  reviewCount: 100,
  photo: undefined,
  address: undefined,
  total,
  currency: 'USD',
  payAtHotel: [],
  refundable: true,
  cancelTimes: [],
  roomName: undefined,
  board: undefined,
});

describe('TripFit', () => {
  describe(flightFits, () => {
    it('accepts a morning out and an afternoon back', () => {
      expect(flightFits(offer({}, {}), rules)).toBeTruthy();
    });

    it('refuses an outbound landing after 6 PM', () => {
      expect(
        flightFits(
          offer({ departAt: '2027-03-12T17:00:00', arriveAt: '2027-03-12T19:30:00' }, {}),
          rules,
        ),
      ).toBeFalsy();
    });

    it('lets a night owl land at 8 PM', () => {
      expect(
        flightFits(
          offer({ departAt: '2027-03-12T17:00:00', arriveAt: '2027-03-12T20:00:00' }, {}),
          { ...rules, clock: 'night_owl' },
        ),
      ).toBeTruthy();
    });

    it('refuses a return before 11 AM', () => {
      expect(
        flightFits(
          offer({}, { departAt: '2027-03-15T07:00:00', arriveAt: '2027-03-15T09:00:00' }),
          rules,
        ),
      ).toBeFalsy();
    });

    it('lets an early bird fly home at 7 AM', () => {
      expect(
        flightFits(
          offer({}, { departAt: '2027-03-15T07:00:00', arriveAt: '2027-03-15T09:00:00' }),
          { ...rules, clock: 'early_bird' },
        ),
      ).toBeTruthy();
    });

    it('refuses a stop for a nonstop traveler', () => {
      expect(flightFits(offer({ stops: 1 }, {}), { ...rules, stops: 'nonstop' })).toBeFalsy();
    });

    it('refuses a leg longer than the limit', () => {
      expect(flightFits(offer({ minutes: 300 }, {}), rules)).toBeFalsy();
    });

    it('refuses a return landing the next day without red-eyes', () => {
      expect(
        flightFits(
          offer({}, { departAt: '2027-03-15T22:00:00', arriveAt: '2027-03-16T01:00:00' }),
          rules,
        ),
      ).toBeFalsy();
    });
  });

  describe(hotelFits, () => {
    it('keeps a 4-star rated 8.5 for a 4-star floor', () => {
      expect(hotelFits({ stars: 4, rating: 8.5 }, 4)).toBeTruthy();
    });

    it('drops a hotel rated under 7.0', () => {
      expect(hotelFits({ stars: 4, rating: 6.9 }, 3)).toBeFalsy();
    });

    it('drops a hotel below the star floor', () => {
      expect(hotelFits({ stars: 3, rating: 9 }, 4)).toBeFalsy();
    });

    it('keeps a hotel not rated yet', () => {
      expect(hotelFits({ stars: 3, rating: undefined }, 3)).toBeTruthy();
    });
  });

  describe(chooseHotel, () => {
    const base = { flight: offer({}, {}), budgetCents: 150_000, nights: 3, adults: 2 };

    it('picks the cheapest hotel inside the nightly band', () => {
      const chosen = chooseHotel({
        ...base,
        hotels: [hotel('cheap', 240), hotel('comfy', 600), hotel('big', 900)],
        band: [180, 300],
      });

      expect('hotels' in chosen && chosen.hotels.map((entry) => entry.hotelId)).toStrictEqual([
        'comfy',
        'cheap',
        'big',
      ]);
    });

    it('falls back to the cheapest that fits the budget', () => {
      const chosen = chooseHotel({
        ...base,
        hotels: [hotel('cheap', 240), hotel('big', 1500)],
        band: [180, 300],
      });

      expect('hotels' in chosen && chosen.hotels[0]?.hotelId).toBe('cheap');
    });

    it('gives the cheapest total when no hotel fits the budget', () => {
      expect(
        chooseHotel({
          ...base,
          budgetCents: 50_000,
          hotels: [hotel('a', 300), hotel('b', 500)],
          band: [100, 180],
        }),
      ).toStrictEqual({
        closestCents: 70_000,
      });
    });
  });
});
