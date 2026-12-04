import * as z from 'zod';

/**
 * The interests a traveler picks from, and that catalog places carry.
 */
export const INTEREST_TAGS = [
  'food',
  'live_music',
  'nightlife',
  'hiking',
  'beaches',
  'history',
  'art',
  'sports',
  'wellness',
  'markets',
  'museums',
  'architecture',
  'wildlife',
  'water_sports',
  'breweries_wine',
  'scenic_drives',
  'snow_sports',
  'theater',
  'shopping',
  'stargazing',
] as const;

/**
 * Hotel needs a traveler can name. Each one goes into the hotel search phrase.
 */
const ACCESSIBILITY_NEEDS = ['step_free', 'roll_in_shower', 'elevator', 'visual_alarms'] as const;

/**
 * Most must-haves a traveler can pick.
 */
const MAX_MUST_HAVES = 3;

/**
 * One schema per question, by question id. A saved answer must pass its question's schema.
 */
const profileValueSchemas = {
  party: z.enum(['solo', 'couple']),
  pace: z.enum(['slow', 'balanced', 'packed']),
  clock: z.enum(['early_bird', 'night_owl', 'either']),
  comfort: z.enum(['easy', 'comfy', 'treat']),
  hotelStyle: z.enum(['boutique', 'big_name', 'design', 'any']),
  interests: z.array(z.enum(INTEREST_TAGS)).min(1).max(INTEREST_TAGS.length),
  mustHaves: z.array(z.enum(INTEREST_TAGS)).max(MAX_MUST_HAVES),
  places: z.object({
    beenLately: z.array(z.string().max(40)).max(60),
    never: z.array(z.string().max(40)).max(60),
  }),
  maxFlightHours: z.union([z.literal(2), z.literal(4), z.literal(6)]),
  stops: z.enum(['nonstop', 'one_stop']),
  redEyes: z.enum(['yes', 'no']),
  accessibility: z.array(z.enum(ACCESSIBILITY_NEEDS)).max(ACCESSIBILITY_NEEDS.length),
};

export type ProfileValues = {
  [K in keyof typeof profileValueSchemas]: z.output<(typeof profileValueSchemas)[K]>;
};
