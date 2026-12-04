import { describe, expect, it } from 'vitest';
import { checkTripRequest, tripRequestSchema } from './TripRequestValidation';

const form = {
  checkin: '2027-03-12',
  checkout: '2027-03-15',
  origin: 'BNA',
  budget: '1800',
  occasion: 'none',
};

describe('TripRequestValidation', () => {
  describe('the request form', () => {
    it('reads the budget as whole dollars', () => {
      expect(tripRequestSchema.parse(form).budget).toBe(1800);
    });

    it('rejects a budget under $300', () => {
      expect(
        tripRequestSchema.safeParse({ ...form, budget: '120' }).error?.issues[0]?.message,
      ).toBe('budget_low');
    });

    it('rejects coming back before leaving', () => {
      expect(
        tripRequestSchema.safeParse({ ...form, checkout: '2027-03-10' }).error?.issues[0]?.message,
      ).toBe('dates_order');
    });

    it('names a missing airport as required', () => {
      const { origin: _origin, ...rest } = form;

      expect(tripRequestSchema.safeParse(rest).error?.issues[0]?.message).toBe('required');
    });
  });

  describe(checkTripRequest, () => {
    it('accepts a trip next spring', () => {
      expect(checkTripRequest(form, '2026-12-03')).toStrictEqual({});
    });

    it('refuses a trip starting today', () => {
      expect(
        checkTripRequest({ ...form, checkin: '2026-12-03', checkout: '2026-12-06' }, '2026-12-03'),
      ).toStrictEqual({
        checkin: 'past_date',
      });
    });

    it('refuses a trip starting more than 330 days out', () => {
      expect(
        checkTripRequest({ ...form, checkin: '2027-11-20', checkout: '2027-11-23' }, '2026-12-03'),
      ).toStrictEqual({ checkin: 'too_far' });
    });

    it('refuses more than 14 nights', () => {
      expect(checkTripRequest({ ...form, checkout: '2027-03-30' }, '2026-12-03')).toStrictEqual({
        checkout: 'too_long',
      });
    });

    it('refuses an airport we do not fly from', () => {
      expect(checkTripRequest({ ...form, origin: 'XXX' }, '2026-12-03')).toStrictEqual({
        origin: 'required',
      });
    });
  });
});
