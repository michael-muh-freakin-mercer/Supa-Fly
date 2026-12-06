import { describe, expect, it } from 'vitest';
import {
  editorsPickSchema,
  editorsPicksSchema,
  isBookablePick,
  pickPricingSchema,
} from './EditorsPickValidation';

const pick = {
  slug: 'asheville-in-october',
  title: 'Asheville when the leaves turn',
  place: {
    city: 'Asheville',
    region: 'NC',
    airport: 'AVL',
    lat: 35.6,
    lon: -82.55,
    timeZone: 'America/New_York',
  },
  nights: [2, 3, 4],
  bestMonths: [10],
  hotel: {
    hotelId: 'lp12345',
    aiSearch: 'small hotel downtown, walk to dinner',
    area: { name: 'Downtown', lat: 35.595, lon: -82.551 },
  },
  interests: ['hiking', 'food'],
  note: 'We would go for the Blue Ridge Parkway and stay for the biscuits.',
  dayIdeas: ['Drive the Parkway north to Craggy Gardens'],
  photo: {
    src: '/photos/dest/asheville.webp',
    alt: 'Asheville at dusk',
    credit: 'Someone, CC BY 4.0',
  },
};

describe('EditorsPickValidation', () => {
  describe('one pick', () => {
    it('accepts a filled-in pick', () => {
      expect(editorsPickSchema.safeParse(pick).success).toBeTruthy();
    });

    it('defaults the country to the US', () => {
      expect(editorsPickSchema.parse(pick).place.country).toBe('US');
    });

    it('accepts a pick abroad with fixed dates', () => {
      const abroad = {
        ...pick,
        place: { ...pick.place, region: 'Thailand', country: 'TH' },
        dates: { checkin: '2027-04-12', checkout: '2027-04-16' },
      };

      expect(editorsPickSchema.safeParse(abroad).success).toBeTruthy();
    });

    it('rejects dates that end before they start', () => {
      const dates = { checkin: '2027-04-16', checkout: '2027-04-12' };

      expect(editorsPickSchema.safeParse({ ...pick, dates }).success).toBeFalsy();
    });

    it('accepts a pick without a hotel id', () => {
      const { hotelId: _hotelId, ...hotel } = pick.hotel;

      expect(editorsPickSchema.safeParse({ ...pick, hotel }).success).toBeTruthy();
    });

    it('rejects nights out of order', () => {
      expect(editorsPickSchema.safeParse({ ...pick, nights: [3, 2, 4] }).success).toBeFalsy();
    });

    it('rejects an interest outside the list', () => {
      expect(editorsPickSchema.safeParse({ ...pick, interests: ['vibes'] }).success).toBeFalsy();
    });

    it('rejects a slug with spaces or capitals', () => {
      expect(editorsPickSchema.safeParse({ ...pick, slug: 'Asheville Fall' }).success).toBeFalsy();
    });
  });

  describe('a pick we do not book', () => {
    const { hotel: _hotel, nights: _nights, ...unbooked } = pick;
    const organizer = { name: 'The Adventurists', url: 'https://theadventurists.com/mongol-rally' };

    it('accepts an organizer in place of a hotel and nights', () => {
      const parsed = editorsPickSchema.parse({ ...unbooked, organizer });

      expect(isBookablePick(parsed)).toBeFalsy();
    });

    it('rejects a pick with neither a hotel nor an organizer', () => {
      expect(editorsPickSchema.safeParse(unbooked).success).toBeFalsy();
    });

    it('rejects a pick with both a hotel and an organizer', () => {
      expect(editorsPickSchema.safeParse({ ...pick, organizer }).success).toBeFalsy();
    });

    it('rejects a hotel without nights', () => {
      expect(editorsPickSchema.safeParse({ ...unbooked, hotel: pick.hotel }).success).toBeFalsy();
    });

    it('rejects an organizer link that is not https', () => {
      const insecure = { ...organizer, url: 'http://theadventurists.com' };

      expect(editorsPickSchema.safeParse({ ...unbooked, organizer: insecure }).success).toBeFalsy();
    });
  });

  describe('the list of picks', () => {
    it('rejects two picks with the same slug', () => {
      expect(editorsPicksSchema.safeParse([pick, pick]).success).toBeFalsy();
    });

    it('accepts an empty list', () => {
      expect(editorsPicksSchema.parse([])).toStrictEqual([]);
    });
  });

  describe('the pricing form', () => {
    it('reads the form and the number of travelers', () => {
      expect(
        pickPricingSchema.parse({
          checkin: '2027-03-12',
          checkout: '2027-03-15',
          origin: 'BNA',
          adults: '2',
        }),
      ).toStrictEqual({ checkin: '2027-03-12', checkout: '2027-03-15', origin: 'BNA', adults: 2 });
    });

    it('rejects a checkout before the checkin', () => {
      const parsed = pickPricingSchema.safeParse({
        checkin: '2027-03-15',
        checkout: '2027-03-12',
        origin: 'BNA',
        adults: '1',
      });

      expect(parsed.error?.issues.map((issue) => issue.message)).toStrictEqual(['dates_order']);
    });

    it('rejects three travelers', () => {
      expect(
        pickPricingSchema.safeParse({
          checkin: '2027-03-12',
          checkout: '2027-03-15',
          origin: 'BNA',
          adults: '3',
        }).success,
      ).toBeFalsy();
    });
  });
});
