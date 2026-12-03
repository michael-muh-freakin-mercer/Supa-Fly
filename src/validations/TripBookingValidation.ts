import * as z from 'zod';

const MAX_TRAVELERS = 6;

const nameSchema = z.string().trim().min(1).max(60);
const isoDate = z.iso.date();
const amount = z.coerce.number().positive();
const currency = z.string().regex(/^[A-Z]{3}$/u);
const digits = (min: number, max: number) =>
  z
    .string()
    .transform((value) => value.replaceAll(/[\s().+-]/gu, ''))
    .pipe(z.string().regex(new RegExp(`^\\d{${min},${max}}$`, 'u')));

const travelerSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  birthday: isoDate.optional(),
  gender: z.enum(['F', 'M']).optional(),
  nationality: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/u)
    .optional(),
});

export const TripBookingValidation = z
  .object({
    reference: z.uuid(),
    mode: z.enum(['sandbox', 'live']),
    confirm: z.literal('on'),
    email: z.email(),
    phoneCountryCode: digits(1, 4),
    phoneNumber: digits(4, 15),
    travelers: z.array(travelerSchema).min(1).max(MAX_TRAVELERS),
    flight: z
      .object({
        offerId: z.string().min(1),
        total: amount,
        currency,
        summary: z.string().min(1),
        startDate: isoDate,
        endDate: isoDate.optional(),
      })
      .optional(),
    hotel: z
      .object({
        offerId: z.string().min(1),
        total: amount,
        currency,
        commission: z.coerce.number().nonnegative().optional(),
        summary: z.string().min(1),
        checkin: isoDate,
        checkout: isoDate,
      })
      .optional(),
  })
  .refine((data) => data.flight !== undefined || data.hotel !== undefined, { path: ['flight'] })
  .refine(
    (data) =>
      data.flight === undefined ||
      data.travelers.every(
        (traveler) => traveler.birthday && traveler.gender && traveler.nationality,
      ),
    // Airlines need each passenger's birthday, gender and nationality.
    { path: ['travelers'] },
  );

export type TripBooking = z.output<typeof TripBookingValidation>;

/**
 * Reads the booking form into the shape `TripBookingValidation` checks. Empty fields read as missing.
 * @param formData - The submitted form.
 * @returns The fields, not yet validated.
 */
export const readTripBookingForm = (formData: FormData) => {
  const field = (name: string) => {
    const value = formData.get(name);

    return typeof value === 'string' && value.trim() !== '' ? value : undefined;
  };
  const count = Math.min(
    Math.max(Math.trunc(Number(field('adults') ?? '1')) || 1, 1),
    MAX_TRAVELERS,
  );
  const flightOfferId = field('flightOfferId');
  const hotelOfferId = field('hotelOfferId');

  return {
    reference: field('reference'),
    mode: field('mode'),
    confirm: field('confirm'),
    email: field('email'),
    phoneCountryCode: field('phoneCountryCode'),
    phoneNumber: field('phoneNumber'),
    travelers: Array.from({ length: count }, (_, index) => ({
      firstName: field(`firstName_${index}`),
      lastName: field(`lastName_${index}`),
      birthday: field(`birthday_${index}`),
      gender: field(`gender_${index}`),
      nationality: field(`nationality_${index}`),
    })),
    flight: flightOfferId && {
      offerId: flightOfferId,
      total: field('flightTotal'),
      currency: field('flightCurrency'),
      summary: field('flightSummary'),
      startDate: field('flightStart'),
      endDate: field('flightEnd'),
    },
    hotel: hotelOfferId && {
      offerId: hotelOfferId,
      total: field('hotelTotal'),
      currency: field('hotelCurrency'),
      commission: field('hotelCommission'),
      summary: field('hotelSummary'),
      checkin: field('checkin'),
      checkout: field('checkout'),
    },
  };
};
