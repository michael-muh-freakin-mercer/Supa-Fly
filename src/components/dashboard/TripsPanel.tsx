import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '@/libs/I18nNavigation';
import { axisMax } from '@/utils/DashboardStats';
import type { SalesSummary } from '@/utils/DashboardStats';
import { fromCents } from '@/utils/TripBooking';
import { DashboardCard } from './DashboardCard';

const SITE_COLOR = '#8b6cf0';
const HUB_COLOR = '#b8991f';

// One dot per booked trip: when it was booked, what it cost, and a bigger dot for more commission.
export const TripsPanel = async (props: {
  days: SalesSummary['perDay'];
  trips: SalesSummary['trips'];
  className?: string;
}) => {
  const t = await getTranslations('TripsPanel');
  const format = await getFormatter();
  const dayIndex = new Map(props.days.map((day, index) => [day.day, index]));
  const max = axisMax(Math.max(0, ...props.trips.map((trip) => trip.totalCents)));
  const maxCommission = Math.max(1, ...props.trips.map((trip) => trip.commissionCents));
  const money = (cents: number) =>
    format.number(fromCents(cents), {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    });
  const date = (day: string) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

  return (
    <DashboardCard
      title={t('title')}
      className={props.className}
      action={
        <ul className="flex gap-3 text-xs text-zinc-400">
          {[
            { label: t('site'), color: SITE_COLOR },
            { label: t('hub'), color: HUB_COLOR },
          ].map((series) => (
            <li key={series.label} className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: series.color }} />
              {series.label}
            </li>
          ))}
        </ul>
      }
    >
      <div className="mt-4 flex min-h-52 flex-1 gap-3 text-xs text-zinc-500">
        <div className="flex w-12 flex-col justify-between text-right">
          {[1, 0.5, 0].map((share) => (
            <span key={share} className="-my-2">
              {money(max * share)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {[0, 25, 50, 75, 100].map((top) => (
            <span
              key={top}
              className="absolute inset-x-0 border-t border-white/10"
              style={{ top: `${top}%` }}
            />
          ))}
          {props.trips.length === 0 && (
            <p className="absolute inset-0 grid place-items-center text-sm">{t('empty')}</p>
          )}
          <div className="absolute inset-x-3 inset-y-0">
            {props.trips.map((trip) => {
              const size = 8 + 18 * Math.sqrt(trip.commissionCents / maxCommission);
              const label = t('dot_label', {
                id: trip.tripId,
                date: date(trip.day),
                total: money(trip.totalCents),
                commission: money(trip.commissionCents),
              });

              return (
                <Link
                  key={trip.tripId}
                  href={`/dashboard/bookings/${trip.tripId}`}
                  aria-label={label}
                  title={label}
                  className="absolute grid size-8 -translate-1/2 place-items-center"
                  style={{
                    left: `${((dayIndex.get(trip.day) ?? 0) / Math.max(props.days.length - 1, 1)) * 100}%`,
                    top: `${100 - (trip.totalCents / max) * 100}%`,
                  }}
                >
                  <span
                    className="rounded-full ring-2 ring-[#121214]"
                    style={{
                      width: size,
                      height: size,
                      backgroundColor: trip.fromSite ? SITE_COLOR : HUB_COLOR,
                    }}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-3 ml-15 flex justify-between text-xs text-zinc-500">
        <span>{date(props.days[0]?.day ?? '')}</span>
        <span>{date(props.days.at(-1)?.day ?? '')}</span>
      </div>
    </DashboardCard>
  );
};
