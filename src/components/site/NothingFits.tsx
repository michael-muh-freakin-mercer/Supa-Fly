import { useLocale, useTranslations } from 'next-intl';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { formatMoney } from '@/utils/SiteFormat';
import type { BuildResult, TripRequest } from '@/utils/SitePackage';
import { BUDGET_DOLLARS } from '@/validations/TripRequestValidation';
import { BudgetSlider } from './BudgetSlider';

// When no trip fit: why, in a line, then the sliding scale to set a new budget and go back to the request with the
// same dates and airport.
export const NothingFits = (props: {
  result: BuildResult;
  request: TripRequest;
  action: string;
}) => {
  const t = useTranslations('NothingFits');
  const locale = useLocale();
  const budgetDollars = Math.round((props.request.budgetCents ?? 0) / 100);
  const closestDollars =
    props.result.closestCents === undefined
      ? undefined
      : Math.ceil(props.result.closestCents / 100);
  const suggestedDollars =
    props.result.suggestedCents === undefined
      ? undefined
      : Math.ceil(props.result.suggestedCents / 100);
  const maxDollars = Math.min(
    BUDGET_DOLLARS.max,
    Math.ceil((Math.max(closestDollars ?? suggestedDollars ?? 0, budgetDollars) * 1.5) / 50) * 50,
  );
  const money = (dollars: number) => formatMoney(dollars * 100, { currency: 'USD', locale });
  const reasons = { budget: t('budget'), dates: t('dates'), nothing: t('nothing') };
  const reason =
    closestDollars === undefined
      ? reasons[props.result.nothingFits ?? 'nothing']
      : t('budget_closest', { closest: money(closestDollars), budget: money(budgetDollars) });

  return (
    <div className="max-w-xl space-y-6">
      <p className="text-lg">{reason}</p>
      <p className="scrawl text-2xl">{t('raise_line')}</p>
      <form action={props.action} className="space-y-4">
        <input type="hidden" name="checkin" value={props.request.checkin} />
        <input type="hidden" name="checkout" value={props.request.checkout} />
        <input type="hidden" name="origin" value={props.request.origin} />
        {props.request.pinned && <input type="hidden" name="place" value={props.request.pinned} />}
        <BudgetSlider
          budgetDollars={budgetDollars}
          closestDollars={closestDollars}
          startDollars={closestDollars ?? suggestedDollars ?? budgetDollars}
          maxDollars={maxDollars}
        />
        <button type="submit" className={BUTTON_CLASS}>
          {t('cta')}
        </button>
      </form>
    </div>
  );
};
