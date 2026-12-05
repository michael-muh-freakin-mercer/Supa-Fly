import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatClock,
  formatDay,
  formatDeadline,
  formatMoney,
  nightsBetween,
} from './SiteFormat';

describe('SiteFormat', () => {
  describe(formatMoney, () => {
    it('drops the cents on whole dollars', () => {
      expect(formatMoney(118_400, { currency: 'USD', locale: 'en' })).toBe('$1,184');
    });

    it('keeps the cents otherwise', () => {
      expect(formatMoney(32_177, { currency: 'USD', locale: 'en' })).toBe('$321.77');
      expect(formatMoney(9800, { currency: 'USD', locale: 'en' })).toBe('$98');
      expect(formatMoney(9850, { currency: 'USD', locale: 'en' })).toBe('$98.50');
    });
  });

  describe(formatDay, () => {
    it('prints the weekday, day and month', () => {
      expect(formatDay('2026-03-13', 'en')).toBe('Fri 13 Mar');
    });
  });

  describe(formatClock, () => {
    it('prints the local wall time as sent, without shifting it', () => {
      expect(formatClock('2027-01-03T06:45:00', 'en')).toBe('6:45 AM');
      expect(formatClock('2027-01-03T20:55', 'en')).toBe('8:55 PM');
    });
  });

  describe(formatDeadline, () => {
    it('prints a GMT deadline in the hotel time zone, with the zone', () => {
      expect(
        formatDeadline('2026-03-13T22:04:00Z', { timeZone: 'America/Los_Angeles', locale: 'en' }),
      ).toBe('Fri 13 Mar, 3:04 PM PDT');
    });
  });

  describe(nightsBetween, () => {
    it('counts the nights between two days', () => {
      expect(nightsBetween('2027-01-03', '2027-01-06')).toBe(3);
    });
  });

  describe(addDays, () => {
    it('adds days across a month end', () => {
      expect(addDays('2027-01-30', 3)).toBe('2027-02-02');
    });
  });
});
