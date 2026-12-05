import { describe, expect, it } from 'vitest';
import { isPlaceholderName, readTravelerForm, travelerDetailsSchema } from './TravelerValidation';

const valid = {
  travelers: [{ firstName: 'Avery', lastName: 'Lindqvist', birthday: '1990-04-12', gender: 'F' }],
  email: 'avery@example.com',
  phoneNumber: '(615) 555-0123',
  state: 'TN',
};

/**
 * Validates traveler details for a one-traveler trip leaving 2027-01-03.
 * @param input - The details.
 * @returns The error messages, by field path.
 */
const errorsOf = (input: unknown) => {
  const parsed = travelerDetailsSchema({ travelers: 1, departureDate: '2027-01-03' }).safeParse(
    input,
  );

  return parsed.success
    ? {}
    : Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]));
};

describe('TravelerValidation', () => {
  describe(isPlaceholderName, () => {
    it('flags placeholder names in any case', () => {
      expect(isPlaceholderName('Test')).toBeTruthy();
      expect(isPlaceholderName(' GUEST ')).toBeTruthy();
      expect(isPlaceholderName('john  doe')).toBeTruthy();
    });

    it('accepts real names', () => {
      expect(isPlaceholderName('Avery')).toBeFalsy();
      expect(isPlaceholderName('Testa')).toBeFalsy();
    });
  });

  describe(travelerDetailsSchema, () => {
    it('accepts a real traveler and keeps the 10-digit phone number', () => {
      const parsed = travelerDetailsSchema({ travelers: 1, departureDate: '2027-01-03' }).parse(
        valid,
      );

      expect(parsed.phoneNumber).toBe('6155550123');
    });

    it('rejects a placeholder name and says why', () => {
      expect(
        errorsOf({ ...valid, travelers: [{ ...valid.travelers[0], firstName: 'Test' }] }),
      ).toStrictEqual({ 'travelers.0.firstName': 'placeholder_name' });
    });

    it('rejects a name with digits', () => {
      expect(
        errorsOf({ ...valid, travelers: [{ ...valid.travelers[0], lastName: 'Lindqvist2' }] }),
      ).toStrictEqual({ 'travelers.0.lastName': 'name_letters' });
    });

    it('blocks residents of seller-of-travel states', () => {
      for (const state of ['CA', 'FL', 'HI', 'IA', 'WA', 'NV']) {
        expect(errorsOf({ ...valid, state })).toStrictEqual({ state: 'blocked_state' });
      }
    });

    it('rejects a traveler under 18 on the day the trip leaves', () => {
      expect(
        errorsOf({ ...valid, travelers: [{ ...valid.travelers[0], birthday: '2009-01-04' }] }),
      ).toStrictEqual({ 'travelers.0.birthday': 'adult_only' });
    });

    it('accepts a traveler who turns 18 the day the trip leaves', () => {
      expect(
        errorsOf({ ...valid, travelers: [{ ...valid.travelers[0], birthday: '2009-01-03' }] }),
      ).toStrictEqual({});
    });

    it('rejects a phone number that is not a US number', () => {
      expect(errorsOf({ ...valid, phoneNumber: '555-0123' })).toStrictEqual({
        phoneNumber: 'invalid_phone',
      });
    });

    it('names every missing field as required', () => {
      expect(
        errorsOf({
          travelers: [
            { firstName: undefined, lastName: undefined, birthday: undefined, gender: undefined },
          ],
          email: undefined,
          phoneNumber: undefined,
          state: undefined,
        }),
      ).toStrictEqual({
        'travelers.0.firstName': 'required',
        'travelers.0.lastName': 'required',
        'travelers.0.birthday': 'invalid_date',
        'travelers.0.gender': 'required',
        email: 'invalid_email',
        phoneNumber: 'invalid_phone',
        state: 'required',
      });
    });

    it('needs one entry per traveler', () => {
      const parsed = travelerDetailsSchema({ travelers: 2, departureDate: '2027-01-03' }).safeParse(
        valid,
      );

      expect(parsed.success).toBeFalsy();
    });
  });

  describe(readTravelerForm, () => {
    it('reads numbered traveler fields and treats empty fields as missing', () => {
      const form = new FormData();
      form.set('firstName_0', 'Avery');
      form.set('lastName_0', ' ');
      form.set('email', 'avery@example.com');

      expect(readTravelerForm(form, 1)).toStrictEqual({
        travelers: [
          { firstName: 'Avery', lastName: undefined, birthday: undefined, gender: undefined },
        ],
        email: 'avery@example.com',
        phoneNumber: undefined,
        state: undefined,
      });
    });
  });
});
