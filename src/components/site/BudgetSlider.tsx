'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { formatMoney } from '@/utils/SiteFormat';

// The sliding scale: a new budget from the old one up, starting where a trip could fit, with the cheapest trip priced
// live marked when there is one.
export const BudgetSlider = (props: {
  budgetDollars: number;
  closestDollars: number | undefined;
  startDollars: number;
  maxDollars: number;
}) => {
  const t = useTranslations('NothingFits');
  const locale = useLocale();
  const [value, setValue] = useState(
    Math.min(props.maxDollars, Math.ceil(props.startDollars / 50) * 50),
  );
  const money = (dollars: number) => formatMoney(dollars * 100, { currency: 'USD', locale });
  const span = props.maxDollars - props.budgetDollars;

  return (
    <div className="space-y-2">
      <label htmlFor="budget" className="field-label text-dim">
        {t('slider_label')}
      </label>
      <div className="relative">
        <input
          id="budget"
          name="budget"
          type="range"
          min={props.budgetDollars}
          max={props.maxDollars}
          step={50}
          value={value}
          onChange={(event) => {
            setValue(Number(event.target.value));
          }}
          aria-valuetext={money(value)}
          className="block min-h-11 w-full accent-spin"
        />
        {props.closestDollars !== undefined && span > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 h-2 w-0.5 bg-signal"
            style={{ left: `${((props.closestDollars - props.budgetDollars) / span) * 100}%` }}
          />
        )}
      </div>
      <p className="flex justify-between font-data text-sm text-dim">
        <span>{money(props.budgetDollars)}</span>
        <output htmlFor="budget" className="text-lg font-bold text-paper">
          {money(value)}
        </output>
        <span>{money(props.maxDollars)}</span>
      </p>
    </div>
  );
};
