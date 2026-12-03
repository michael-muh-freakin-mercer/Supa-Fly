import { describe, expect, it } from 'vitest';
import { readTripBookingForm, TripBookingValidation } from '@/validations/TripBookingValidation';
import { priceRose, toCents } from './TripBooking';

const REFERENCE = '0b7e2c64-5a1f-4a63-9a43-3f4f8d7c2e10';

const form = (fields: Record<string, string>) => {
  const data = new FormData();

  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }

  return data;
};

const hotelOnly = {
  reference: REFERENCE,
  mode: 'sandbox',
  confirm: 'on',
  adults: '1',
  email: 'avery@example.com',
  phoneCountryCode: '+1',
  phoneNumber: '(615) 555-0123',
  firstName_0: 'Avery',
  lastName_0: 'Lindqvist',
  hotelOfferId: 'offer-1',
  hotelTotal: '29.73',
  hotelCurrency: 'USD',
  hotelCommission: '2.69',
  hotelSummary: 'The STRAT',
  checkin: '2026-12-24',
  checkout: '2026-12-27',
};

describe(toCents, () => {
  it('rounds amounts to whole cents', () => {
    expect(toCents(317.54)).toBe(31_754);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
});

describe(priceRose, () => {
  it('flags a hold that costs a cent more', () => {
    expect(priceRose({ agreed: 317.54, held: 317.55 })).toBeTruthy();
  });

  it('lets an equal or lower price through', () => {
    expect(priceRose({ agreed: 317.54, held: 317.54 })).toBeFalsy();
    expect(priceRose({ agreed: 317.54, held: 300 })).toBeFalsy();
  });
});

describe(readTripBookingForm, () => {
  it('reads a hotel-only booking and cleans the phone number', () => {
    const parsed = TripBookingValidation.parse(readTripBookingForm(form(hotelOnly)));

    expect(parsed.flight).toBeUndefined();
    expect(parsed.hotel?.total).toBe(29.73);
    expect(parsed.phoneCountryCode).toBe('1');
    expect(parsed.phoneNumber).toBe('6155550123');
  });

  it('reads one traveler per adult, at most six', () => {
    expect(readTripBookingForm(form({ adults: '3' })).travelers).toHaveLength(3);
    expect(readTripBookingForm(form({ adults: '99999' })).travelers).toHaveLength(6);
    expect(readTripBookingForm(form({ adults: 'x' })).travelers).toHaveLength(1);
  });

  it('refuses a flight without each passenger’s birthday, gender and nationality', () => {
    const withFlight = {
      ...hotelOnly,
      flightOfferId: 'flight-1',
      flightTotal: '317.54',
      flightCurrency: 'USD',
      flightSummary: 'BNA ⇄ LAS',
      flightStart: '2026-12-24',
    };

    expect(
      TripBookingValidation.safeParse(readTripBookingForm(form(withFlight))).success,
    ).toBeFalsy();
    expect(
      TripBookingValidation.safeParse(
        readTripBookingForm(
          form({ ...withFlight, birthday_0: '1990-04-12', gender_0: 'F', nationality_0: 'us' }),
        ),
      ).success,
    ).toBeTruthy();
  });

  it('refuses a booking that is not confirmed or has nothing selected', () => {
    const { confirm: _confirm, ...unconfirmed } = hotelOnly;
    const { hotelOfferId: _hotel, ...empty } = hotelOnly;

    expect(
      TripBookingValidation.safeParse(readTripBookingForm(form(unconfirmed))).success,
    ).toBeFalsy();
    expect(TripBookingValidation.safeParse(readTripBookingForm(form(empty))).success).toBeFalsy();
  });
});
