import { describe, expect, it } from 'vitest';
import { countByDay, countByState, countFunnelVisitors } from './SpinTripStats';

describe('SpinTrip stats', () => {
  describe('Count by state', () => {
    it('sorts states by count, then alphabetically', () => {
      const rows = [{ state: 'TX' }, { state: 'CA' }, { state: 'TX' }, { state: 'AZ' }];

      expect(countByState(rows)).toStrictEqual([
        { state: 'TX', count: 2 },
        { state: 'AZ', count: 1 },
        { state: 'CA', count: 1 },
      ]);
    });
  });

  describe('Count by day', () => {
    it('fills days with no sign-ups with zero, oldest first', () => {
      const today = new Date('2026-12-02T15:00:00Z');
      const rows = [
        { created_at: '2026-12-02T01:00:00Z' },
        { created_at: '2026-12-02T23:00:00Z' },
        { created_at: '2026-11-30T12:00:00Z' },
        { created_at: '2026-11-20T12:00:00Z' },
      ];

      expect(countByDay(rows, { days: 3, today })).toStrictEqual([
        { day: '2026-11-30', count: 1 },
        { day: '2026-12-01', count: 0 },
        { day: '2026-12-02', count: 2 },
      ]);
    });
  });

  describe('Funnel visitors', () => {
    it('counts each visitor once per step', () => {
      const rows = [
        { name: 'landing_view', visitor: 'a' },
        { name: 'landing_view', visitor: 'a' },
        { name: 'landing_view', visitor: 'b' },
        { name: 'landing_view', visitor: 'c' },
        { name: 'landing_view', visitor: 'd' },
        { name: 'waitlist_join', visitor: 'b' },
      ];

      const steps = countFunnelVisitors(rows);

      expect(steps.at(0)).toStrictEqual({ step: 'landing_view', visitors: 4, shareOfLanding: 1 });
      expect(steps.at(-1)).toStrictEqual({
        step: 'waitlist_join',
        visitors: 1,
        shareOfLanding: 0.25,
      });
    });

    it('returns no share when nobody viewed the landing page', () => {
      const steps = countFunnelVisitors([{ name: 'app_open', visitor: 'a' }]);

      expect(steps.find((step) => step.step === 'app_open')).toStrictEqual({
        step: 'app_open',
        visitors: 1,
        shareOfLanding: null,
      });
    });
  });
});
