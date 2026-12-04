import * as z from 'zod';
import { findAirport } from '@/data/Airports';
import { addDays, nightsBetween } from '@/utils/SiteFormat';

/**
 * Why the trip is happening, if there's a reason.
 */
export const OCCASIONS = ['none', 'birthday', 'anniversary', 'honeymoon', 'celebration'] as const;

/**
 * The all-in budget's limits, in dollars.
 */
export const BUDGET_DOLLARS = { min: 300, max: 25_000 } as const;

// Longest trip, and how far out a trip can start: flights sell about 11 months ahead.
const MAX_NIGHTS = 14;
const MAX_DAYS_OUT = 330;

/**
 * The trip request: exact dates, the airport, the all-in budget in dollars, the occasion and the place pinned in the
 * link, if any. Who's going comes from the profile.
 */
export const tripRequestSchema = z
  .object({
    checkin: z.iso.date('invalid_date'),
    checkout: z.iso.date('invalid_date'),
    origin: z.string('required').regex(/^[A-Z]{3}$/u, 'required'),
    budget: z.coerce
      .number('required')
      .int('whole_dollars')
      .min(BUDGET_DOLLARS.min, 'budget_low')
      .max(BUDGET_DOLLARS.max, 'budget_high'),
    occasion: z.enum(OCCASIONS, 'required'),
    pinned: z.string().max(40).optional(),
  })
  .refine((request) => request.checkout > request.checkin, {
    path: ['checkout'],
    message: 'dates_order',
  });

/**
 * Checks a parsed request against the calendar and the airports: it starts tomorrow at the earliest and within 330
 * days, lasts 14 nights at most, and leaves from an airport we know.
 * @param request - The parsed request.
 * @param today - Today, `YYYY-MM-DD`.
 * @returns Error keys by field name; empty when the request fits.
 */
export const checkTripRequest = (
  request: { checkin: string; checkout: string; origin: string },
  today: string,
): Record<string, string> => ({
  ...(request.checkin <= today ? { checkin: 'past_date' } : {}),
  ...(request.checkin > addDays(today, MAX_DAYS_OUT) ? { checkin: 'too_far' } : {}),
  ...(nightsBetween(request.checkin, request.checkout) > MAX_NIGHTS
    ? { checkout: 'too_long' }
    : {}),
  ...(findAirport(request.origin) ? {} : { origin: 'required' }),
});

/**
 * What the build API answers: the build's id, or why it didn't start and the field errors.
 */
export const buildResponseSchema = z.object({
  id: z.string().optional(),
  error: z.enum(['unavailable', 'blocked', 'profile', 'invalid']).optional(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});
