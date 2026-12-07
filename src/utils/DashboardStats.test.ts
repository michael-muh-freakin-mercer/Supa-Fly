import { describe, expect, it } from 'vitest';
import { summarizeSales } from './DashboardStats';

const today = new Date('2026-12-07T15:00:00Z');

const sale = (options: { tripId: number; day: string; totalCents: number }) => ({
  tripId: options.tripId,
  totalCents: options.totalCents,
  commissionCents: options.totalCents / 10,
  createdAt: new Date(`${options.day}T12:00:00Z`),
  fromSite: true,
});

describe('DashboardStats', () => {
  describe(summarizeSales, () => {
    it('fills empty days with zero, oldest first', () => {
      const summary = summarizeSales([], { days: 3, today });

      expect(summary.perDay.map((day) => day.day)).toStrictEqual([
        '2026-12-05',
        '2026-12-06',
        '2026-12-07',
      ]);
      expect(summary.totalCents).toBe(0);
      expect(summary.change).toBeNull();
    });

    it('compares the period with the one before it', () => {
      const summary = summarizeSales(
        [
          sale({ tripId: 1, day: '2026-12-01', totalCents: 10_000 }),
          sale({ tripId: 2, day: '2026-12-07', totalCents: 15_000 }),
        ],
        { days: 3, today },
      );

      expect(summary.totalCents).toBe(15_000);
      expect(summary.previousTotalCents).toBe(0);

      const week = summarizeSales(
        [
          sale({ tripId: 1, day: '2026-11-28', totalCents: 10_000 }),
          sale({ tripId: 2, day: '2026-12-07', totalCents: 15_000 }),
        ],
        { days: 7, today },
      );

      expect(week.previousTotalCents).toBe(10_000);
      expect(week.change).toBe(0.5);
    });

    it('adds the legs of one trip into one dot', () => {
      const summary = summarizeSales(
        [
          sale({ tripId: 1, day: '2026-12-07', totalCents: 10_000 }),
          sale({ tripId: 1, day: '2026-12-07', totalCents: 20_000 }),
        ],
        { days: 7, today },
      );

      expect(summary.trips).toStrictEqual([
        {
          tripId: 1,
          day: '2026-12-07',
          totalCents: 30_000,
          commissionCents: 3000,
          fromSite: true,
        },
      ]);
    });
  });
});
