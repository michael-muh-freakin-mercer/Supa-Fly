'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useActionState } from 'react';
import type { TripBookingFormState } from '@/actions/TripBookingActions';
import { submitTripBooking } from '@/actions/TripBookingActions';

const INPUT = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2';
const LABEL = 'text-sm font-medium text-slate-700';

/**
 * Keeps only the named entries that are set.
 * @param values - The entries.
 * @param names - The names to keep.
 * @returns The entries kept.
 */
const pick = (values: Record<string, string>, names: string[]) =>
  Object.fromEntries(
    names.flatMap((name) => (values[name] === undefined ? [] : [[name, values[name]]])),
  );

export const TripBookingForm = (props: {
  mode: 'sandbox' | 'live';
  adults: number;
  needsPassengerDetails: boolean;
  currency: string;
  hidden: Record<string, string>;
}) => {
  const t = useTranslations('TripBookingForm');
  const format = useFormatter();
  const [state, formAction, isPending] = useActionState<TripBookingFormState, FormData>(
    submitTripBooking,
    { values: {} },
  );
  // A price change comes back in the state, so the next send agrees to the new price.
  const hidden = { ...props.hidden, ...pick(state.values, ['flightTotal', 'hotelTotal']) };
  const value = (name: string, fallback = '') => state.values[name] ?? fallback;
  const total = Number(hidden.flightTotal ?? 0) + Number(hidden.hotelTotal ?? 0);
  const totalText = format.number(total, { style: 'currency', currency: props.currency });

  return (
    <form action={formAction} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title')}</h3>
      {Object.entries(hidden).map(([name, hiddenValue]) => (
        <input key={name} type="hidden" name={name} value={hiddenValue} />
      ))}

      {Array.from({ length: props.adults }, (_, index) => (
        <fieldset key={index} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <legend className="mb-2 font-semibold text-slate-900">
            {t('traveler_legend', { number: index + 1 })}
          </legend>
          <label className={LABEL}>
            {t('first_name_label')}
            <input
              name={`firstName_${index}`}
              defaultValue={value(`firstName_${index}`)}
              required
              maxLength={60}
              className={INPUT}
            />
          </label>
          <label className={LABEL}>
            {t('last_name_label')}
            <input
              name={`lastName_${index}`}
              defaultValue={value(`lastName_${index}`)}
              required
              maxLength={60}
              className={INPUT}
            />
          </label>
          {props.needsPassengerDetails && (
            <>
              <label className={LABEL}>
                {t('birthday_label')}
                <input
                  type="date"
                  name={`birthday_${index}`}
                  defaultValue={value(`birthday_${index}`)}
                  required
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                {t('gender_label')}
                <select
                  name={`gender_${index}`}
                  defaultValue={value(`gender_${index}`)}
                  required
                  className={INPUT}
                >
                  <option value="">{t('gender_choose')}</option>
                  <option value="F">{t('gender_f')}</option>
                  <option value="M">{t('gender_m')}</option>
                </select>
              </label>
              <label className={LABEL}>
                {t('nationality_label')}
                <input
                  name={`nationality_${index}`}
                  defaultValue={value(`nationality_${index}`, 'US')}
                  required
                  minLength={2}
                  maxLength={2}
                  className={`${INPUT} uppercase`}
                />
              </label>
            </>
          )}
        </fieldset>
      ))}

      <fieldset className="grid gap-4 sm:grid-cols-[2fr_1fr_2fr]">
        <legend className="mb-2 font-semibold text-slate-900">{t('contact_legend')}</legend>
        <label className={LABEL}>
          {t('email_label')}
          <input
            type="email"
            name="email"
            defaultValue={value('email')}
            required
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          {t('phone_country_label')}
          <input
            name="phoneCountryCode"
            defaultValue={value('phoneCountryCode', '1')}
            required
            inputMode="numeric"
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          {t('phone_label')}
          <input
            type="tel"
            name="phoneNumber"
            defaultValue={value('phoneNumber')}
            required
            className={INPUT}
          />
        </label>
      </fieldset>

      {state.error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-red-700">
          {t(`error_${state.error}`, { detail: state.detail ?? '', total: totalText })}
        </p>
      )}

      <label
        className={`flex items-start gap-2 ${props.mode === 'live' ? 'font-semibold text-red-700' : 'text-slate-700'}`}
      >
        <input type="checkbox" name="confirm" required className="mt-1 size-4" />
        {t(`confirm_${props.mode}`, { total: totalText })}
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {isPending ? t('submitting') : t('submit', { total: totalText })}
      </button>
    </form>
  );
};
