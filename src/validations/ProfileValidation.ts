import * as z from 'zod';
import { findDestination } from '@/data/Destinations';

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

export type InterestTag = (typeof INTEREST_TAGS)[number];

/**
 * The questionnaire's version, saved with each answer. Raise it when a question or its options change meaning.
 */
export const QUESTIONNAIRE_VERSION = 1;

/**
 * The questions, in the order they're asked.
 */
export const QUESTIONS = [
  'party',
  'pace',
  'clock',
  'comfort',
  'hotelStyle',
  'interests',
  'mustHaves',
  'places',
  'maxFlightHours',
  'stops',
  'redEyes',
  'accessibility',
] as const;

export type QuestionId = (typeof QUESTIONS)[number];

/**
 * The questions answered with one tap, and their options in the order they're shown.
 */
export const CHOICE_OPTIONS = {
  party: ['solo', 'couple'],
  pace: ['slow', 'balanced', 'packed'],
  clock: ['early_bird', 'night_owl', 'either'],
  comfort: ['easy', 'comfy', 'treat'],
  hotelStyle: ['boutique', 'big_name', 'design', 'any'],
  maxFlightHours: [2, 4, 6],
  stops: ['nonstop', 'one_stop'],
  redEyes: ['yes', 'no'],
} as const;

export type ChoiceQuestion = keyof typeof CHOICE_OPTIONS;

/**
 * What each comfort step means for the hotel: the fewest stars, and a rough nightly price in dollars (no top for a
 * treat).
 */
export const COMFORT_LEVELS = {
  easy: { starFloor: 3, nightlyDollars: [100, 180] },
  comfy: { starFloor: 4, nightlyDollars: [180, 300] },
  treat: { starFloor: 4, nightlyDollars: [300, undefined] },
} as const;

/**
 * Hotel needs a traveler can name. Each one goes into the hotel search phrase.
 */
export const ACCESSIBILITY_NEEDS = [
  'step_free',
  'roll_in_shower',
  'elevator',
  'visual_alarms',
] as const;

/**
 * Most must-haves a traveler can pick.
 */
export const MAX_MUST_HAVES = 3;

/**
 * One schema per question, by question id. A saved answer must pass its question's schema.
 */
const profileValueSchemas = {
  party: z.enum(CHOICE_OPTIONS.party, 'required'),
  pace: z.enum(CHOICE_OPTIONS.pace, 'required'),
  clock: z.enum(CHOICE_OPTIONS.clock, 'required'),
  comfort: z.enum(CHOICE_OPTIONS.comfort, 'required'),
  hotelStyle: z.enum(CHOICE_OPTIONS.hotelStyle, 'required'),
  interests: z.array(z.enum(INTEREST_TAGS)).min(1, 'required').max(INTEREST_TAGS.length),
  mustHaves: z.array(z.enum(INTEREST_TAGS)).max(MAX_MUST_HAVES, 'too_many'),
  places: z.object({
    beenLately: z.array(z.string().max(40)).max(60),
    never: z.array(z.string().max(40)).max(60),
  }),
  maxFlightHours: z.literal(CHOICE_OPTIONS.maxFlightHours, 'required'),
  stops: z.enum(CHOICE_OPTIONS.stops, 'required'),
  redEyes: z.enum(CHOICE_OPTIONS.redEyes, 'required'),
  accessibility: z.array(z.enum(ACCESSIBILITY_NEEDS)).max(ACCESSIBILITY_NEEDS.length),
};

/**
 * One saved answer: the value, the questionnaire version it was given under, and when.
 * @param value - The question's schema.
 * @returns The answer's schema; a question not answered yet has none.
 */
const answerSchema = <T extends z.ZodType>(value: T) =>
  z.object({ value, version: z.int().positive(), answeredAt: z.iso.datetime() }).optional();

/**
 * A traveler's answers, by question.
 */
const profileAnswersSchema = z.object({
  party: answerSchema(profileValueSchemas.party),
  pace: answerSchema(profileValueSchemas.pace),
  clock: answerSchema(profileValueSchemas.clock),
  comfort: answerSchema(profileValueSchemas.comfort),
  hotelStyle: answerSchema(profileValueSchemas.hotelStyle),
  interests: answerSchema(profileValueSchemas.interests),
  mustHaves: answerSchema(profileValueSchemas.mustHaves),
  places: answerSchema(profileValueSchemas.places),
  maxFlightHours: answerSchema(profileValueSchemas.maxFlightHours),
  stops: answerSchema(profileValueSchemas.stops),
  redEyes: answerSchema(profileValueSchemas.redEyes),
  accessibility: answerSchema(profileValueSchemas.accessibility),
});

export type ProfileAnswers = z.output<typeof profileAnswersSchema>;

/**
 * Every answer of a finished questionnaire, without when each was given.
 */
export type CompleteProfile = {
  [K in keyof typeof profileValueSchemas]: z.output<(typeof profileValueSchemas)[K]>;
};

/**
 * Reads a finished questionnaire's answers.
 * @param answers - The saved answers.
 * @returns Every answer's value, or undefined while a question is unanswered.
 */
export const completeProfile = (answers: ProfileAnswers): CompleteProfile | undefined => {
  const { party, pace, clock, comfort, hotelStyle, interests, mustHaves } = answers;
  const { places, maxFlightHours, stops, redEyes, accessibility } = answers;

  if (!party || !pace || !clock || !comfort || !hotelStyle || !interests || !mustHaves) {
    return undefined;
  }

  if (!places || !maxFlightHours || !stops || !redEyes || !accessibility) {
    return undefined;
  }

  return {
    party: party.value,
    pace: pace.value,
    clock: clock.value,
    comfort: comfort.value,
    hotelStyle: hotelStyle.value,
    interests: interests.value,
    mustHaves: mustHaves.value,
    places: places.value,
    maxFlightHours: maxFlightHours.value,
    stops: stops.value,
    redEyes: redEyes.value,
    accessibility: accessibility.value,
  };
};

// Questions answered with checkboxes named `value`.
const CHECKBOX_QUESTIONS = new Set<QuestionId>(['interests', 'mustHaves', 'accessibility']);

/**
 * Reads one question's form into the value its schema checks. Places are checkboxes named `been` and `never`, by
 * catalog id: a place ticked as both counts as never, and an id the catalog doesn't have is dropped.
 * @param question - The question.
 * @param formData - Its form.
 * @returns The raw value.
 */
export const readAnswerForm = (question: QuestionId, formData: FormData) => {
  if (question === 'places') {
    const known = (name: string) =>
      formData
        .getAll(name)
        .map(String)
        .filter((id) => findDestination(id));
    const never = known('never');

    return { beenLately: known('been').filter((id) => !never.includes(id)), never };
  }

  if (CHECKBOX_QUESTIONS.has(question)) {
    return formData.getAll('value').map(String);
  }

  const value = formData.get('value');

  return question === 'maxFlightHours' ? Number(value) : value;
};

/**
 * Adds one answer to the saved ones, with today's questionnaire version. Must-haves are kept to the interests still
 * picked.
 * @param options - The saved answers, the question, its raw value and the time.
 * @returns The answers to save, or the error key of the new answer.
 */
export const mergeAnswer = (options: {
  answers: ProfileAnswers;
  question: QuestionId;
  value: unknown;
  now: Date;
}) => {
  const parsed = profileAnswersSchema.safeParse({
    ...options.answers,
    [options.question]: {
      value: options.value,
      version: QUESTIONNAIRE_VERSION,
      answeredAt: options.now.toISOString(),
    },
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'invalid' };
  }

  const { interests, mustHaves } = parsed.data;

  return {
    answers:
      interests && mustHaves
        ? {
            ...parsed.data,
            mustHaves: {
              ...mustHaves,
              value: mustHaves.value.filter((tag) => interests.value.includes(tag)),
            },
          }
        : parsed.data,
  };
};

/**
 * Reads saved answers back. Answers that no longer pass today's schemas are dropped as a whole, so the questionnaire
 * asks again.
 * @param stored - The saved answers.
 * @returns The answers.
 */
export const readStoredAnswers = (stored: unknown): ProfileAnswers =>
  profileAnswersSchema.safeParse(stored).data ?? {};
