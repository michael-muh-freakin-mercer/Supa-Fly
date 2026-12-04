'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Airport } from '@/data/Airports';
import { useRouter } from '@/libs/I18nNavigation';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { nightsBetween } from '@/utils/SiteFormat';
import {
  BUDGET_DOLLARS,
  buildResponseSchema,
  OCCASIONS,
} from '@/validations/TripRequestValidation';

const INPUT_CLASS =
  'mt-1 block min-h-12 w-full rounded border border-rule bg-flap px-3 text-paper aria-invalid:border-signal';

const FIELD_ERRORS = [
  'required',
  'invalid_date',
  'dates_order',
  'past_date',
  'too_far',
  'too_long',
  'whole_dollars',
  'budget_low',
  'budget_high',
] as const;

type FormState = {
  pending: boolean;
  error?: 'unavailable' | 'blocked' | 'profile' | 'invalid' | 'network';
  fieldErrors?: Record<string, string>;
};

/**
 * Reads a field's error key, keeping only the keys the form has copy for.
 * @param state - The form's state.
 * @param name - The field.
 * @returns The key, or undefined without an error.
 */
const errorFor = (state: FormState, name: string) => {
  const key = state.fieldErrors?.[name];

  return key === undefined
    ? undefined
    : (FIELD_ERRORS.find((known) => known === key) ?? 'required');
};

/**
 * Sends the trip request to the build API.
 * @param form - The filled-in form.
 * @returns The build's id, or why it didn't start.
 */
const requestBuild = async (
  form: FormData,
): Promise<{ id?: string; error?: FormState['error']; fieldErrors?: Record<string, string> }> => {
  const response = await fetch('/api/trips/build', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(form)),
  }).catch(() => null);

  if (!response) {
    return { error: 'network' };
  }

  const parsed = buildResponseSchema.safeParse(await response.json().catch(() => null));

  return parsed.success ? parsed.data : { error: 'unavailable' };
};

// One field's error line, under the field.
const FieldError = (props: { id: string; message: string | undefined }) =>
  props.message ? (
    <p id={props.id} className="mt-1 text-sm text-signal">
      {props.message}
    </p>
  ) : null;

// The trip request: exact dates, the airport, the all-in budget and the occasion. It starts a build and sends the
// traveler to the waiting board.
export const TripRequestForm = (props: {
  airports: Airport[];
  defaults: { checkin: string; checkout: string; origin: string; budget: string };
  adults: number;
  pinned: string | undefined;
}) => {
  const t = useTranslations('TripRequestForm');
  const router = useRouter();
  const [state, setState] = useState<FormState>({ pending: false });
  const [dates, setDates] = useState({
    checkin: props.defaults.checkin,
    checkout: props.defaults.checkout,
  });
  const nights = nightsBetween(dates.checkin, dates.checkout);
  const message = (name: string) => {
    const error = errorFor(state, name);

    return error && t(`error_${error}`, { min: BUDGET_DOLLARS.min, max: BUDGET_DOLLARS.max });
  };
  const describedBy = (name: string) => (errorFor(state, name) ? `${name}-error` : undefined);

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setState({ pending: true });
        const result = await requestBuild(form);

        if (result.id) {
          router.push(`/trip/${result.id}`);

          return;
        }

        setState({
          pending: false,
          error: result.error ?? 'unavailable',
          fieldErrors: result.fieldErrors,
        });
      }}
    >
      {props.pinned && <input type="hidden" name="pinned" value={props.pinned} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {(['checkin', 'checkout'] as const).map((name) => (
          <div key={name}>
            <label htmlFor={name} className="field-label text-dim">
              {t(name)}
            </label>
            <input
              id={name}
              name={name}
              type="date"
              defaultValue={dates[name]}
              onChange={(event) => {
                setDates({ ...dates, [name]: event.target.value });
              }}
              aria-invalid={errorFor(state, name) !== undefined}
              aria-describedby={describedBy(name)}
              className={INPUT_CLASS}
            />
            <FieldError id={`${name}-error`} message={message(name)} />
          </div>
        ))}
      </div>
      {nights > 0 && <p className="font-data text-sm text-dim">{t('nights', { count: nights })}</p>}
      <div>
        <label htmlFor="origin" className="field-label text-dim">
          {t('origin')}
        </label>
        <select
          id="origin"
          name="origin"
          defaultValue={props.defaults.origin}
          aria-invalid={errorFor(state, 'origin') !== undefined}
          aria-describedby={describedBy('origin')}
          className={INPUT_CLASS}
        >
          <option value="" disabled>
            {t('choose')}
          </option>
          {props.airports.map((airport) => (
            <option key={airport.code} value={airport.code}>
              {airport.city} ({airport.code})
            </option>
          ))}
        </select>
        <FieldError id="origin-error" message={errorFor(state, 'origin') && t('error_origin')} />
      </div>
      <div>
        <label htmlFor="budget" className="field-label text-dim">
          {t('budget')}
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-data text-dim">
            $
          </span>
          <input
            id="budget"
            name="budget"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={props.defaults.budget}
            placeholder="1500"
            aria-invalid={errorFor(state, 'budget') !== undefined}
            aria-describedby={['budget-hint', describedBy('budget')].filter(Boolean).join(' ')}
            className={`${INPUT_CLASS} pl-7 font-data`}
          />
        </div>
        <p id="budget-hint" className="mt-1 text-sm text-dim">
          {t('budget_hint', { count: props.adults })}
        </p>
        <FieldError id="budget-error" message={message('budget')} />
      </div>
      <div>
        <label htmlFor="occasion" className="field-label text-dim">
          {t('occasion')}
        </label>
        <select id="occasion" name="occasion" defaultValue="none" className={INPUT_CLASS}>
          {OCCASIONS.map((occasion) => (
            <option key={occasion} value={occasion}>
              {t(`occasion_${occasion}`)}
            </option>
          ))}
        </select>
      </div>
      {state.error && state.error !== 'invalid' && (
        <p role="alert" className="text-signal">
          {t(`error_form_${state.error}`)}
        </p>
      )}
      <button type="submit" disabled={state.pending} className={BUTTON_CLASS}>
        {state.pending ? t('submit_pending') : t('submit')}
      </button>
    </form>
  );
};
