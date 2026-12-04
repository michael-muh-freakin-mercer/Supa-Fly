import * as z from 'zod';
import { INTEREST_TAGS } from './ProfileValidation';

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

/**
 * One editors' pick: a place we'd go, how long, when, the hotel to price, what it's good for, our note and day ideas.
 * See `docs/editors-picks.md` for how to fill one in.
 */
export const editorsPickSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u),
    title: z.string().min(1).max(80),
    place: z.object({
      city: z.string().min(1),
      state: z.string().length(2),
      airport: z.string().regex(/^[A-Z]{3}$/u),
      lat: latitude,
      lon: longitude,
      // IANA, such as `America/Chicago`: hotel deadlines show in it.
      timeZone: z.string().min(3),
    }),
    nights: z.tuple([z.int().min(1), z.int().min(1), z.int().max(14)]),
    bestMonths: z.array(z.int().min(1).max(12)).min(1),
    hotel: z.object({
      // The hotel we'd book. Without one, or when it's full, the AI search finds one near the area's point.
      hotelId: z.string().min(1).optional(),
      aiSearch: z.string().min(3).max(200),
      area: z.object({ name: z.string().min(1), lat: latitude, lon: longitude }),
    }),
    interests: z.array(z.enum(INTEREST_TAGS)).min(1),
    note: z.string().min(1).max(400),
    dayIdeas: z.array(z.string().min(1).max(160)).max(8),
    photo: z.object({ src: z.string().min(1), alt: z.string().min(1), credit: z.string().min(1) }),
  })
  .refine((pick) => pick.nights[0] <= pick.nights[1] && pick.nights[1] <= pick.nights[2], {
    message: 'nights must be [min, ideal, max]',
    path: ['nights'],
  });

export type EditorsPick = z.output<typeof editorsPickSchema>;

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
