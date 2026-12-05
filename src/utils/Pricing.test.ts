import { describe, expect, it } from 'vitest';
import {
  allInPrice,
  FLIGHT_MARGIN_PERCENT,
  HOTEL_MARGIN_PERCENT,
  needsPriceConfirm,
} from './Pricing';

describe('Pricing', () => {
  describe('margins', () => {
    it('sells hotels at a 20% margin', () => {
      expect(HOTEL_MARGIN_PERCENT).toBe(20);
    });

    it('sells flights at cost', () => {
      expect(FLIGHT_MARGIN_PERCENT).toBe(0);
    });
  });

  describe(allInPrice, () => {
    const resortFee = { description: 'Resort fee', amount: 98, currency: 'USD' };

    it('adds the flight, the hotel and the fees paid at the hotel', () => {
      const price = allInPrice({
        flightTotal: 321.77,
        hotelTotal: 412.76,
        payAtHotel: [resortFee],
        travelers: 1,
        currency: 'USD',
      });

      expect(price).toMatchObject({
        totalCents: 83_253,
        flightCents: 32_177,
        hotelNowCents: 41_276,
        atHotelCents: 9800,
        perPersonCents: undefined,
        hasUnpricedFee: false,
      });
    });

    it('adds every pay-at-hotel fee', () => {
      const price = allInPrice({
        flightTotal: 100,
        hotelTotal: 200,
        payAtHotel: [resortFee, { description: 'City tax', amount: 12.5, currency: 'USD' }],
        travelers: 1,
        currency: 'USD',
      });

      expect(price.totalCents).toBe(41_050);
    });

    it('gives the price per person for two travelers, rounded up', () => {
      const price = allInPrice({
        flightTotal: 643.55,
        hotelTotal: 412.76,
        payAtHotel: [],
        travelers: 2,
        currency: 'USD',
      });

      expect(price.totalCents).toBe(105_631);
      expect(price.perPersonCents).toBe(52_816);
    });

    it('flags a fee with no amount or in another currency instead of adding it', () => {
      const price = allInPrice({
        flightTotal: 100,
        hotelTotal: 200,
        payAtHotel: [
          { description: 'Parking', amount: undefined, currency: 'USD' },
          { description: 'Tourist tax', amount: 5, currency: 'EUR' },
        ],
        travelers: 1,
        currency: 'USD',
      });

      expect(price.totalCents).toBe(30_000);
      expect(price.hasUnpricedFee).toBeTruthy();
    });
  });

  describe(needsPriceConfirm, () => {
    const quoted = { flightCents: 32_177, hotelNowCents: 41_276, atHotelCents: 9800 };

    it('lets the same prices through', () => {
      expect(needsPriceConfirm({ quoted, held: quoted, hotelChanged: false })).toBeFalsy();
    });

    it('lets lower prices through', () => {
      const held = { ...quoted, hotelNowCents: 40_000 };

      expect(needsPriceConfirm({ quoted, held, hotelChanged: false })).toBeFalsy();
    });

    it('asks for a confirm when a leg costs a cent more', () => {
      const held = { ...quoted, flightCents: 32_178 };

      expect(needsPriceConfirm({ quoted, held, hotelChanged: false })).toBeTruthy();
    });

    it('asks for a confirm when the fees paid at the hotel rise', () => {
      const held = { ...quoted, atHotelCents: 9900 };

      expect(needsPriceConfirm({ quoted, held, hotelChanged: false })).toBeTruthy();
    });

    it('asks for a confirm when a different hotel held, even at the same price', () => {
      expect(needsPriceConfirm({ quoted, held: quoted, hotelChanged: true })).toBeTruthy();
    });
  });
});
