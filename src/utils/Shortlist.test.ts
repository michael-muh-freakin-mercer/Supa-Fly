import { describe, expect, it } from 'vitest';
import type { Airport } from '@/data/Airports';
import type { Destination } from '@/data/Destinations';
import type { CompleteProfile } from '@/validations/ProfileValidation';
import type { ShortlistInput } from './Shortlist';
import {
  dropReason,
  estimateFlightHours,
  scorePlace,
  shortlist,
  whyItFits,
  whyQuote,
} from './Shortlist';

const nashville: Airport = {
  code: 'BNA',
  city: 'Nashville',
  name: 'Nashville International',
  lat: 36.12,
  lon: -86.68,
  region: 'SE',
};

const place = (overrides: Partial<Destination>): Destination => ({
  id: 'austin',
  city: 'Austin',
  region: 'Texas',
  lat: 30.27,
  lon: -97.74,
  timeZone: 'America/Chicago',
  airport: 'AUS',
  blurb: '',
  hotelRate: [150, 300],
  fares: { NE: 300, SE: 250, MW: 250, SC: 150, MT: 250, W: 300 },
  nights: [2, 3, 5],
  acts: [],
  eves: [],
  interests: ['live_music', 'food', 'nightlife'],
  bestMonths: [3, 4, 10],
  photo: { src: '/photos/dest/austin.webp', credit: '' },
  reviewed: false,
  ...overrides,
});

const profile: CompleteProfile = {
  party: 'couple',
  pace: 'balanced',
  clock: 'either',
  comfort: 'easy',
  hotelStyle: 'any',
  interests: ['live_music', 'food', 'hiking'],
  mustHaves: ['live_music'],
  places: { beenLately: [], never: [] },
  maxFlightHours: 4,
  stops: 'one_stop',
  redEyes: 'no',
  accessibility: [],
};

const input: ShortlistInput = {
  profile,
  origin: nashville,
  checkin: '2027-03-12',
  checkout: '2027-03-15',
  adults: 2,
  budgetCents: 180_000,
  pinned: undefined,
};

describe('Shortlist', () => {
  describe(dropReason, () => {
    it('keeps a place that fits', () => {
      expect(dropReason(place({}), input)).toBeUndefined();
    });

    it('drops a place on the never list', () => {
      expect(
        dropReason(place({}), {
          ...input,
          profile: { ...profile, places: { beenLately: [], never: ['austin'] } },
        }),
      ).toBe('skipped');
    });

    it('drops a place visited lately', () => {
      expect(
        dropReason(place({}), {
          ...input,
          profile: { ...profile, places: { beenLately: ['austin'], never: [] } },
        }),
      ).toBe('skipped');
    });

    it('drops the home city', () => {
      expect(
        dropReason(place({ id: 'nashville', airport: 'BNA', lat: 36.16, lon: -86.78 }), input),
      ).toBe('home');
    });

    it('drops a place when the trip is too short for it', () => {
      expect(dropReason(place({ nights: [4, 5, 7] }), input)).toBe('nights');
    });

    it('drops a place too far to fly within the limit', () => {
      expect(dropReason(place({ id: 'honolulu', lat: 21.31, lon: -157.86 }), input)).toBe('flight');
    });

    it('keeps a far place with no flight limit', () => {
      expect(
        dropReason(place({ id: 'honolulu', lat: 21.31, lon: -157.86 }), {
          ...input,
          profile: { ...profile, maxFlightHours: 6 },
        }),
      ).toBeUndefined();
    });

    it('drops a place whose rough floor is over the budget', () => {
      expect(dropReason(place({}), { ...input, budgetCents: 60_000 })).toBe('budget');
    });
  });

  describe('scoring', () => {
    it('counts must-haves triple, other interests once and the best month twice', () => {
      expect(scorePlace(whyItFits(place({}), input))).toBe(3 + 1 + 2);
    });

    it('adds one when a spin pinned the place', () => {
      expect(scorePlace(whyItFits(place({}), { ...input, pinned: 'austin' }))).toBe(7);
    });

    it('ranks the better match first and keeps the cheapest budget drop', () => {
      const result = shortlist(
        [
          place({ id: 'denver', interests: ['hiking'], lat: 39.74, lon: -104.99 }),
          place({}),
          place({
            id: 'miami',
            fares: { NE: 900, SE: 900, MW: 900, SC: 900, MT: 900, W: 900 },
            lat: 25.76,
            lon: -80.19,
          }),
        ],
        input,
      );

      expect([
        result.places.map((entry) => entry.place.id),
        result.cheapestBudgetDrop,
      ]).toStrictEqual([['austin', 'denver'], (900 * 2 + 150 * 3) * 100]);
    });
  });

  describe(estimateFlightHours, () => {
    it('guesses Nashville to Austin at about 2 hours', () => {
      expect(Math.round(estimateFlightHours(nashville, place({})))).toBe(2);
    });
  });

  describe(whyQuote, () => {
    it('quotes must-haves first', () => {
      expect(
        whyQuote({ mustHaves: ['food'], interests: ['art'], bestMonth: false, pinned: false }),
      ).toStrictEqual({
        kind: 'must_haves',
        tags: ['food'],
      });
    });

    it('quotes up to three interests when no must-have matches', () => {
      expect(
        whyQuote({
          mustHaves: [],
          interests: ['art', 'food', 'museums', 'theater'],
          bestMonth: true,
          pinned: false,
        }),
      ).toStrictEqual({ kind: 'interests', tags: ['art', 'food', 'museums'] });
    });
  });
});
