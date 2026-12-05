import { describe, expect, it } from 'vitest';
import { flightTerms, hotelTerms } from './LegTerms';

describe('LegTerms', () => {
  describe(hotelTerms, () => {
    it('reads a refundable rate as free to cancel until its earliest deadline', () => {
      expect(
        hotelTerms({
          refundable: true,
          cancelTimes: ['2027-01-02 23:59:59', '2026-12-29 20:00:00'],
        }),
      ).toStrictEqual({ kind: 'free_cancel', deadline: '2026-12-29T20:00:00.000Z' });
    });

    it('reads a refundable rate without a deadline as refundable', () => {
      expect(hotelTerms({ refundable: true, cancelTimes: [] })).toStrictEqual({
        kind: 'refundable',
      });
    });

    it('reads any other rate as non-refundable', () => {
      expect(hotelTerms({ refundable: false, cancelTimes: ['2026-12-29 20:00:00'] })).toStrictEqual(
        { kind: 'non_refundable' },
      );
    });
  });

  describe(flightTerms, () => {
    it('reads a refund that comes only as a voucher as a voucher', () => {
      expect(flightTerms({ refund: 'fee', change: 'fee', voucherOnly: true })).toStrictEqual({
        refund: 'voucher',
        change: 'fee',
      });
    });

    it('keeps a non-refundable fare non-refundable whatever the summary says', () => {
      expect(flightTerms({ refund: 'none', change: 'none', voucherOnly: true })).toStrictEqual({
        refund: 'none',
        change: 'none',
      });
    });

    it('keeps a free refund free', () => {
      expect(flightTerms({ refund: 'free', change: 'free', voucherOnly: false })).toStrictEqual({
        refund: 'free',
        change: 'free',
      });
    });
  });
});
