'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { TravelerFormState } from '@/actions/SiteCheckoutActions';
import { holdTripHotel, submitTravelers } from '@/actions/SiteCheckoutActions';
import { Link, useRouter } from '@/libs/I18nNavigation';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { US_STATES } from '@/validations/TravelerValidation';
import type { BoardRow } from './DepartureBoard';
import { DepartureBoard } from './DepartureBoard';

const FIELD_ERRORS = [
  'required',
  'too_long',
  'name_letters',
  'placeholder_name',
  'invalid_date',
  'adult_only',
  'invalid_email',
  'invalid_phone',
  'blocked_state',
] as const;

type FieldError = (typeof FIELD_ERRORS)[number];

type FormError = NonNullable<TravelerFormState['error']> | 'no_hotel';

type HoldStep = 'flight' | 'hotel' | 'done';

const INPUT_CLASS =
  'mt-1 block min-h-12 w-full rounded border border-rule bg-flap px-3 text-paper aria-invalid:border-signal';

/**
 * Reads a field's error key, keeping only the keys the form has copy for.
 * @param errors - The error keys by field name.
 * @param name - The field.
 * @returns The key, `invalid` for an unknown one, or undefined without an error.
 */
const errorFor = (errors: Record<string, string> | undefined, name: string) => {
  const key = errors?.[name];

  return key === undefined ? undefined : (FIELD_ERRORS.find((known) => known === key) ?? 'invalid');
};

// One labeled input with its error under it.
const Field = (props: {
  name: string;
  label: string;
  error: FieldError | 'invalid' | undefined;
  children: (aria: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}) => {
  const t = useTranslations('TravelerForm');
  const errorId = `${props.name}-error`;

  return (
    <div>
      <label htmlFor={props.name} className="field-label text-dim">
        {props.label}
      </label>
      {props.children({
        id: props.name,
        'aria-invalid': props.error !== undefined,
        ...(props.error ? { 'aria-describedby': errorId } : {}),
      })}
      {props.error && (
        <p id={errorId} className="mt-1 text-sm text-signal">
          {t(`error_${props.error}`)}
        </p>
      )}
    </div>
  );
};

// The traveler details form for one package. On submit it holds the flight, then a hotel, flipping the board as each
// lands, then opens checkout.
export const TravelerForm = (props: {
  buildId: string;
  index: number;
  adults: number;
  flightLabel: string;
  hotelLabel: string;
}) => {
  const t = useTranslations('TravelerForm');
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>();
  const [error, setError] = useState<FormError>();
  const [step, setStep] = useState<HoldStep>();

  const board: BoardRow[] = step
    ? [
        {
          key: 'flight',
          label: t('board_flight'),
          value: props.flightLabel,
          status: step === 'flight' ? t('board_holding') : t('board_held'),
          done: step !== 'flight',
        },
        {
          key: 'hotel',
          label: t('board_hotel'),
          value: props.hotelLabel,
          status: { flight: t('board_waiting'), hotel: t('board_holding'), done: t('board_held') }[
            step
          ],
          done: step === 'done',
        },
      ]
    : [];

  const hold = async (formData: FormData) => {
    setError(undefined);
    setStep('flight');
    const result = await submitTravelers({ buildId: props.buildId, index: props.index }, formData);
    setFieldErrors(result.fieldErrors);

    if (!result.reference) {
      setStep(undefined);
      setError(result.error ?? 'unavailable');

      return;
    }

    setStep('hotel');
    const hotel = await holdTripHotel(result.reference);

    if (hotel.outcome === 'none') {
      setStep(undefined);
      setError('no_hotel');

      return;
    }

    setStep('done');
    router.push(`/checkout/${result.reference}`);
  };

  return (
    <form action={hold} noValidate className="space-y-8">
      {Array.from({ length: props.adults }, (_, index) => (
        <fieldset key={index} className="space-y-4">
          <legend className="font-display text-xl font-semibold uppercase">
            {index === 0 ? t('lead_traveler') : t('second_traveler')}
          </legend>
          <p className="text-sm text-dim">{t('names_hint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name={`firstName_${index}`}
              label={t('first_name')}
              error={errorFor(fieldErrors, `firstName_${index}`)}
            >
              {(aria) => (
                <input
                  {...aria}
                  name={aria.id}
                  autoComplete={index === 0 ? 'given-name' : 'off'}
                  className={INPUT_CLASS}
                />
              )}
            </Field>
            <Field
              name={`lastName_${index}`}
              label={t('last_name')}
              error={errorFor(fieldErrors, `lastName_${index}`)}
            >
              {(aria) => (
                <input
                  {...aria}
                  name={aria.id}
                  autoComplete={index === 0 ? 'family-name' : 'off'}
                  className={INPUT_CLASS}
                />
              )}
            </Field>
            <Field
              name={`birthday_${index}`}
              label={t('birthday')}
              error={errorFor(fieldErrors, `birthday_${index}`)}
            >
              {(aria) => (
                <input
                  {...aria}
                  name={aria.id}
                  type="date"
                  autoComplete={index === 0 ? 'bday' : 'off'}
                  className={INPUT_CLASS}
                />
              )}
            </Field>
            <Field
              name={`gender_${index}`}
              label={t('gender')}
              error={errorFor(fieldErrors, `gender_${index}`)}
            >
              {(aria) => (
                <select {...aria} name={aria.id} defaultValue="" className={INPUT_CLASS}>
                  <option value="" disabled>
                    {t('choose')}
                  </option>
                  <option value="F">{t('gender_f')}</option>
                  <option value="M">{t('gender_m')}</option>
                </select>
              )}
            </Field>
          </div>
          {index === 0 && <p className="text-sm text-dim">{t('why_birthday')}</p>}
        </fieldset>
      ))}

      <fieldset className="space-y-4">
        <legend className="font-display text-xl font-semibold uppercase">{t('contact')}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="email" label={t('email')} error={errorFor(fieldErrors, 'email')}>
            {(aria) => (
              <input
                {...aria}
                name="email"
                type="email"
                autoComplete="email"
                className={INPUT_CLASS}
              />
            )}
          </Field>
          <Field name="phoneNumber" label={t('phone')} error={errorFor(fieldErrors, 'phoneNumber')}>
            {(aria) => (
              <input
                {...aria}
                name="phoneNumber"
                type="tel"
                autoComplete="tel-national"
                className={INPUT_CLASS}
              />
            )}
          </Field>
          <Field name="state" label={t('state')} error={errorFor(fieldErrors, 'state')}>
            {(aria) => (
              <select
                {...aria}
                name="state"
                defaultValue=""
                autoComplete="address-level1"
                className={INPUT_CLASS}
              >
                <option value="" disabled>
                  {t('choose')}
                </option>
                {US_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </fieldset>

      {step && <DepartureBoard rows={board} caption={t('board_caption')} />}

      {error && error !== 'invalid' && (
        <p role="alert" className="text-signal">
          {t(`error_form_${error}`)}{' '}
          {(error === 'unavailable' || error === 'no_hotel' || error === 'gone') && (
            <Link href={`/trip/${props.buildId}`} className="text-paper underline">
              {t('see_other_trips')}
            </Link>
          )}
        </p>
      )}
      {error === 'invalid' && (
        <p role="alert" className="text-signal">
          {t('error_form_invalid')}
        </p>
      )}

      <button type="submit" disabled={step !== undefined} className={BUTTON_CLASS}>
        {step === undefined ? t('submit') : t('submit_pending')}
      </button>
      <p className="text-sm text-dim">{t('nothing_charged_yet')}</p>
    </form>
  );
};
