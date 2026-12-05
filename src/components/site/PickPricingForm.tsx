'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import type { PickPricingState } from '@/actions/PickActions';
import { pricePickAction } from '@/actions/PickActions';
import type { Airport } from '@/data/Airports';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { DepartureBoard } from './DepartureBoard';

const INPUT_CLASS =
  'mt-1 block min-h-12 w-full rounded border border-rule bg-flap px-3 text-paper aria-invalid:border-signal';

const FIELD_ERRORS = [
  'required',
  'invalid_date',
  'dates_order',
  'past_date',
  'nights_range',
] as const;

/**
 * Reads a field's error key, keeping only the keys the form has copy for.
 * @param state - The form's state.
 * @param name - The field.
 * @returns The key, or undefined without an error.
 */
const errorFor = (state: PickPricingState, name: string) => {
  const key = state.fieldErrors?.[name];

  return key === undefined
    ? undefined
    : (FIELD_ERRORS.find((known) => known === key) ?? 'required');
};

// The form that prices a pick: dates, the airport to leave from and one or two travelers. While it prices, the
// board shows what's being looked up.
export const PickPricingForm = (props: {
  slug: string;
  airport: string;
  areaName: string;
  airports: Airport[];
  defaults: { checkin: string; checkout: string };
  nights: [number, number, number];
}) => {
  const t = useTranslations('PickPricingForm');
  const [state, formAction, isPending] = useActionState(pricePickAction.bind(null, props.slug), {});
  const fields = [
    { name: 'checkin', label: t('checkin'), value: props.defaults.checkin },
    { name: 'checkout', label: t('checkout'), value: props.defaults.checkout },
  ];
  const originError = errorFor(state, 'origin');

  return (
    <form action={formAction} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const error = errorFor(state, field.name);

          return (
            <div key={field.name}>
              <label htmlFor={field.name} className="field-label text-dim">
                {field.label}
              </label>
              <input
                id={field.name}
                name={field.name}
                type="date"
                defaultValue={field.value}
                aria-invalid={error !== undefined}
                aria-describedby={error ? `${field.name}-error` : undefined}
                className={INPUT_CLASS}
              />
              {error && (
                <p id={`${field.name}-error`} className="mt-1 text-sm text-signal">
                  {t(`error_${error}`, { min: props.nights[0], max: props.nights[2] })}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div>
        <label htmlFor="origin" className="field-label text-dim">
          {t('origin')}
        </label>
        <select
          id="origin"
          name="origin"
          defaultValue=""
          aria-invalid={originError !== undefined}
          aria-describedby={originError ? 'origin-error' : undefined}
          className={INPUT_CLASS}
        >
          <option value="" disabled>
            {t('choose')}
          </option>
          {props.airports
            .filter((airport) => airport.code !== props.airport)
            .map((airport) => (
              <option key={airport.code} value={airport.code}>
                {airport.city} ({airport.code})
              </option>
            ))}
        </select>
        {originError && (
          <p id="origin-error" className="mt-1 text-sm text-signal">
            {t('error_origin')}
          </p>
        )}
      </div>
      <fieldset>
        <legend className="field-label text-dim">{t('adults')}</legend>
        <div className="mt-1 flex gap-3">
          {[1, 2].map((count) => (
            <label
              key={count}
              className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded border border-rule bg-flap font-display text-lg uppercase has-checked:border-spin has-checked:text-spin"
            >
              <input
                type="radio"
                name="adults"
                value={count}
                defaultChecked={count === 2}
                className="sr-only"
              />
              {t('adults_count', { count })}
            </label>
          ))}
        </div>
      </fieldset>

      {isPending && (
        <DepartureBoard
          caption={t('board_caption')}
          rows={[
            {
              key: 'flight',
              label: t('board_flight'),
              value: props.airport,
              status: t('board_pricing'),
              done: false,
            },
            {
              key: 'hotel',
              label: t('board_hotel'),
              value: props.areaName,
              status: t('board_pricing'),
              done: false,
            },
          ]}
        />
      )}
      {state.error && state.error !== 'invalid' && (
        <p role="alert" className="text-signal">
          {t(`error_form_${state.error}`)}
        </p>
      )}

      <button type="submit" disabled={isPending} className={BUTTON_CLASS}>
        {isPending ? t('submit_pending') : t('submit')}
      </button>
      {isPending && <p className="text-sm text-dim">{t('pricing_line')}</p>}
    </form>
  );
};
