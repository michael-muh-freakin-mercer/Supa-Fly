import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '@/libs/I18nNavigation';
import { SALES_RANGES } from '@/utils/DashboardStats';
import type { SalesRange, SalesSummary } from '@/utils/DashboardStats';
import { fromCents } from '@/utils/TripBooking';
import { DashboardCard } from './DashboardCard';
import { SalesChart } from './SalesChart';

export const SalesPanel = async (props: {
  sales: SalesSummary;
  range: SalesRange;
  mode: 'sandbox' | 'live';
  className?: string;
}) => {
  const t = await getTranslations('SalesPanel');
  const tMode = await getTranslations('NuiteeStatusPanel');
  const format = await getFormatter();
  const money = (cents: number) =>
    format.number(fromCents(cents), { style: 'currency', currency: 'USD' });
  const labels: Record<SalesRange, string> = {
    week: t('range_week'),
    month: t('range_month'),
    quarter: t('range_quarter'),
  };

  return (
    <DashboardCard
      title={t('title', { mode: tMode(props.mode) })}
      className={props.className}
      action={
        <nav aria-label={t('range_label')}>
          <ul className="flex gap-1 text-xs">
            {Object.entries(labels).map(([range, label]) => (
              <li key={range}>
                <Link
                  href={`/dashboard?range=${range}`}
                  scroll={false}
                  aria-current={range === props.range ? 'true' : undefined}
                  className={`block rounded-full border border-white/10 px-3 py-1.5 ${range === props.range ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      }
    >
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-5xl font-light tracking-tight">{money(props.sales.totalCents)}</p>
        {props.sales.change !== null && (
          <p
            className={`rounded-full px-3 py-1 text-xs font-medium text-zinc-950 ${props.sales.change < 0 ? 'bg-red-400' : 'bg-emerald-400'}`}
          >
            {props.sales.change < 0 ? '↓' : '↑'}{' '}
            {format.number(Math.abs(props.sales.change), {
              style: 'percent',
              maximumFractionDigits: 1,
            })}
          </p>
        )}
        <p className="text-sm text-zinc-400">
          {t('summary', {
            days: SALES_RANGES[props.range],
            commission: money(props.sales.commissionCents),
          })}
        </p>
      </div>
      <SalesChart days={props.sales.perDay} />
    </DashboardCard>
  );
};
