import { getFormatter, getTranslations } from 'next-intl/server';
import { getWaitlist } from '@/libs/SpinTrip';
import { countByDay, countByState } from '@/utils/SpinTripStats';

export const WaitlistPanel = async () => {
  const t = await getTranslations('WaitlistPanel');
  const format = await getFormatter();
  const rows = await getWaitlist();

  const today = new Date();
  const perDay = countByDay(rows, { days: 14, today });
  const lastWeek = perDay.slice(-7).reduce((sum, day) => sum + day.count, 0);
  const byState = countByState(rows);
  const busiestDay = Math.max(1, ...perDay.map((day) => day.count));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title')}</h3>

      <dl className="mt-4 grid grid-cols-3 gap-4">
        {[
          { label: t('total'), value: rows.length },
          { label: t('last_7_days'), value: lastWeek },
          { label: t('states'), value: byState.length },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg bg-slate-50 p-4">
            <dt className="text-sm text-slate-500">{stat.label}</dt>
            <dd className="text-3xl font-bold text-indigo-600">{format.number(stat.value)}</dd>
          </div>
        ))}
      </dl>

      <h4 className="mt-6 font-semibold text-slate-900">{t('per_day_title')}</h4>
      <ol className="mt-2 flex h-32 items-end gap-1">
        {perDay.map((day) => (
          <li
            key={day.day}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            title={`${day.day}: ${day.count}`}
          >
            <span className="text-xs text-slate-500">{day.count}</span>
            <span
              className="w-full rounded-t bg-indigo-500"
              style={{ height: `${(day.count / busiestDay) * 100}%` }}
            />
            <span className="text-[10px] text-slate-400">
              {format.dateTime(new Date(`${day.day}T00:00:00Z`), {
                day: 'numeric',
                month: 'numeric',
                timeZone: 'UTC',
              })}
            </span>
          </li>
        ))}
      </ol>

      <h4 className="mt-6 font-semibold text-slate-900">{t('top_states_title')}</h4>
      {byState.length > 0 ? (
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 font-medium">{t('state_column')}</th>
              <th className="py-1 text-right font-medium">{t('count_column')}</th>
            </tr>
          </thead>
          <tbody>
            {byState.slice(0, 10).map((row) => (
              <tr key={row.state} className="border-t border-slate-100">
                <td className="py-1">{row.state}</td>
                <td className="py-1 text-right">{format.number(row.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-slate-500">{t('empty')}</p>
      )}
    </section>
  );
};
