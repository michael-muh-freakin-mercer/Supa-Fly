import { getFormatter, getTranslations } from 'next-intl/server';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { countByDay, countByState } from '@/utils/SpinTripStats';

const ARC_COLORS = ['#8b6cf0', '#b8991f', '#1fa971', '#52525b'];

export const WaitlistPanel = async (props: {
  rows: { state: string; created_at: string }[];
  className?: string;
}) => {
  const t = await getTranslations('WaitlistPanel');
  const format = await getFormatter();

  const perDay = countByDay(props.rows, { days: 14, today: new Date() });
  const lastWeek = perDay.slice(-7).reduce((sum, day) => sum + day.count, 0);
  const busiestDay = Math.max(1, ...perDay.map((day) => day.count));
  const byState = countByState(props.rows);
  const rest = byState.slice(3).reduce((sum, row) => sum + row.count, 0);
  const slices = [
    ...byState.slice(0, 3),
    ...(rest > 0 ? [{ state: t('other'), count: rest }] : []),
  ];
  // Each arc starts where the ones before it end, as a share of the whole ring.
  const arcs = slices.map((slice, index) => ({
    ...slice,
    color: ARC_COLORS[index],
    share: (slice.count / props.rows.length) * 100,
    start:
      (slices.slice(0, index).reduce((sum, before) => sum + before.count, 0) / props.rows.length) *
      100,
  }));

  return (
    <DashboardCard title={t('title')} className={props.className}>
      <div className="relative mx-auto mt-3 size-40">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#ffffff14" strokeWidth="5" />
          {arcs.map((arc) => (
            <circle
              key={arc.state}
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke={arc.color}
              strokeWidth="5"
              pathLength="100"
              strokeDasharray={`${Math.max(arc.share - 1, 0.5)} 100`}
              strokeDashoffset={-arc.start}
            />
          ))}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="text-4xl font-light">{format.number(props.rows.length)}</p>
          <p className="text-xs text-zinc-400">{t('total')}</p>
        </div>
      </div>

      {arcs.length > 0 ? (
        <ul className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-zinc-300">
          {arcs.map((arc) => (
            <li key={arc.state} className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: arc.color }} />
              {arc.state} {format.number(arc.count)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-center text-sm text-zinc-400">{t('empty')}</p>
      )}

      <p className="mt-4 text-xs text-zinc-500">{t('last_7_days', { count: lastWeek })}</p>
      <ol className="mt-2 flex h-10 items-end gap-0.5" aria-label={t('per_day_title')}>
        {perDay.map((day) => (
          <li
            key={day.day}
            className="flex h-full flex-1 items-end"
            title={`${day.day}: ${day.count}`}
          >
            <span className="sr-only">{`${day.day}: ${day.count}`}</span>
            <span
              className="min-h-px w-full rounded-t bg-[#8b6cf0]"
              style={{ height: `${(day.count / busiestDay) * 100}%` }}
            />
          </li>
        ))}
      </ol>
    </DashboardCard>
  );
};
