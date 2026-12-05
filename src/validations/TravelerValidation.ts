import * as z from 'zod';

/**
 * US states (and D.C.) a traveler can live in, by postal code.
 */
export const US_STATES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'DC',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
] as const;

/**
 * States with seller-of-travel laws SpinTrip hasn't registered under yet. Residents are stopped before any hold.
 */
const SELLER_OF_TRAVEL_STATES = new Set<string>(['CA', 'FL', 'HI', 'IA', 'WA', 'NV']);

// Names Nuitee refuses at prebook as placeholders (error 43002), and the usual stand-ins people type.
const PLACEHOLDER_NAMES = new Set([
  'test',
  'tester',
  'testing',
  'guest',
  'name',
  'first',
  'last',
  'firstname',
  'lastname',
  'first name',
  'last name',
  'traveler',
  'traveller',
  'passenger',
  'user',
  'sample',
  'demo',
  'none',
  'na',
  'n/a',
  'xxx',
  'asdf',
  'abc',
  'foo',
  'bar',
  'null',
  'undefined',
  'john doe',
  'jane doe',
  'doe',
]);

/**
 * Checks whether a name is a placeholder rather than a real one.
 * @param name - The name, as typed.
 * @returns True for a placeholder such as "Test".
 */
export const isPlaceholderName = (name: string) =>
  PLACEHOLDER_NAMES.has(name.trim().toLowerCase().replaceAll(/\s+/gu, ' '));

/**
 * The years between a birthday and a day.
 * @param birthday - The birthday, `YYYY-MM-DD`.
 * @param on - The day, `YYYY-MM-DD`.
 * @returns The age in whole years.
 */
const ageOn = (birthday: string, on: string) => {
  const [by, bm, bd] = birthday.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  const hadBirthday = (m ?? 0) > (bm ?? 0) || ((m ?? 0) === (bm ?? 0) && (d ?? 0) >= (bd ?? 0));

  return (y ?? 0) - (by ?? 0) - (hadBirthday ? 0 : 1);
};

// Error messages are translation keys (`TravelerForm.error_<key>`), shown next to the field.
const nameSchema = z
  .string('required')
  .trim()
  .min(1, 'required')
  .max(60, 'too_long')
  .regex(/^[\p{L}][\p{L}' .-]*$/u, 'name_letters')
  .refine((name) => !isPlaceholderName(name), 'placeholder_name');

/**
 * Builds the checkout's traveler form schema for one trip: names as on each traveler's ID, birthdays (adults only on
 * the day the trip leaves), the lead traveler's email and phone, and the state they live in.
 * @param options - How many travelers and the day the trip leaves, `YYYY-MM-DD`.
 * @returns The schema.
 */
export const travelerDetailsSchema = (options: { travelers: number; departureDate: string }) =>
  z.object({
    travelers: z
      .array(
        z.object({
          firstName: nameSchema,
          lastName: nameSchema,
          birthday: z.iso
            .date('invalid_date')
            .refine((birthday) => ageOn(birthday, options.departureDate) >= 18, 'adult_only')
            .refine((birthday) => ageOn(birthday, options.departureDate) < 120, 'invalid_date'),
          gender: z.enum(['F', 'M'], 'required'),
        }),
      )
      .length(options.travelers),
    email: z.email('invalid_email'),
    phoneNumber: z
      .string('invalid_phone')
      .transform((value) => value.replaceAll(/[\s().+-]/gu, ''))
      .pipe(z.string().regex(/^1?\d{10}$/u, 'invalid_phone'))
      .transform((value) => value.slice(-10)),
    state: z
      .enum(US_STATES, 'required')
      .refine((state) => !SELLER_OF_TRAVEL_STATES.has(state), 'blocked_state'),
  });

export type TravelerDetails = z.output<ReturnType<typeof travelerDetailsSchema>>;

/**
 * Reads the traveler form into the shape `travelerDetailsSchema` checks. Empty fields read as missing.
 * @param formData - The submitted form.
 * @param travelers - How many travelers the form has.
 * @returns The fields, not yet validated.
 */
export const readTravelerForm = (formData: FormData, travelers: number) => {
  const field = (name: string) => {
    const value = formData.get(name);

    return typeof value === 'string' && value.trim() !== '' ? value : undefined;
  };

  return {
    travelers: Array.from({ length: travelers }, (_, index) => ({
      firstName: field(`firstName_${index}`),
      lastName: field(`lastName_${index}`),
      birthday: field(`birthday_${index}`),
      gender: field(`gender_${index}`),
    })),
    email: field('email'),
    phoneNumber: field('phoneNumber'),
    state: field('state'),
  };
};
