import * as z from 'zod';
import { INTEREST_TAGS } from './ProfileValidation';

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

/**
 * One editors' pick: a place we'd go, how long, when, the hotel to price, what it's good for, our note and day ideas.
 * A pick we don't book, such as a rally someone else runs, names its organizer instead of a hotel and nights.
 * See `docs/editors-picks.md` for how to fill one in.
 */
export const editorsPickSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u),
    title: z.string().min(1).max(80),
    place: z.object({
      city: z.string().min(1),
      // Shown after the city: the two-letter state at home, the country abroad.
      region: z.string().min(2).max(40),
      // ISO 3166 code. Abroad, the page tells travelers to bring a passport.
      country: z
        .string()
        .regex(/^[A-Z]{2}$/u)
        .default('US'),
      airport: z.string().regex(/^[A-Z]{3}$/u),
      lat: latitude,
      lon: longitude,
      // IANA, such as `America/Chicago`: hotel deadlines show in it.
      timeZone: z.string().min(3),
    }),
    // The dates we'd go, such as a festival's. The pricing form starts on them while they're ahead.
    dates: z.object({ checkin: z.iso.date(), checkout: z.iso.date() }).optional(),
    nights: z.tuple([z.int().min(1), z.int().min(1), z.int().max(14)]).optional(),
    bestMonths: z.array(z.int().min(1).max(12)).min(1),
    hotel: z
      .object({
        // The hotel we'd book. Without one, or when it's full, the AI search finds one near the area's point.
        hotelId: z.string().min(1).optional(),
        aiSearch: z.string().min(3).max(200),
        area: z.object({ name: z.string().min(1), lat: latitude, lon: longitude }),
      })
      .optional(),
    // Who runs a trip we don't book. The page sends travelers to them instead of pricing it.
    organizer: z
      .object({ name: z.string().min(1).max(60), url: z.url({ protocol: /^https$/u }) })
      .optional(),
    interests: z.array(z.enum(INTEREST_TAGS)).min(1),
    note: z.string().min(1).max(400),
    dayIdeas: z.array(z.string().min(1).max(160)).max(8),
    photo: z.object({ src: z.string().min(1), alt: z.string().min(1), credit: z.string().min(1) }),
  })
  .refine(
    (pick) =>
      !pick.nights || (pick.nights[0] <= pick.nights[1] && pick.nights[1] <= pick.nights[2]),
    { message: 'nights must be [min, ideal, max]', path: ['nights'] },
  )
  .refine((pick) => !pick.dates || pick.dates.checkout > pick.dates.checkin, {
    message: 'dates must end after they start',
    path: ['dates'],
  })
  .refine(
    (pick) =>
      pick.organizer
        ? !pick.hotel && !pick.nights
        : pick.hotel !== undefined && pick.nights !== undefined,
    { message: 'a pick has a hotel and nights, or an organizer, not both', path: ['organizer'] },
  );

export type EditorsPick = z.output<typeof editorsPickSchema>;

/**
 * A pick we book: it has a hotel to price and a range of nights.
 */
export type BookablePick = EditorsPick & {
  hotel: NonNullable<EditorsPick['hotel']>;
  nights: NonNullable<EditorsPick['nights']>;
};

/**
 * Tells a pick we book from one we only write about.
 * @param pick - The pick.
 * @returns Whether it has a hotel and nights to price.
 */
export const isBookablePick = (pick: EditorsPick): pick is BookablePick =>
  pick.hotel !== undefined && pick.nights !== undefined;

/**
 * Checks a list of picks: each pick, and that no two share a slug.
 */
export const editorsPicksSchema = z
  .array(editorsPickSchema)
  .refine((picks) => new Set(picks.map((pick) => pick.slug)).size === picks.length, {
    message: 'slugs must be unique',
  });

/**
 * The form that prices a pick: dates, the airport to leave from and one or two travelers.
 */
export const pickPricingSchema = z
  .object({
    checkin: z.iso.date('invalid_date'),
    checkout: z.iso.date('invalid_date'),
    origin: z.string('required').regex(/^[A-Z]{3}$/u, 'required'),
    adults: z.coerce.number().int().min(1, 'required').max(2, 'required'),
  })
  .refine((form) => form.checkout > form.checkin, { message: 'dates_order', path: ['checkout'] });
