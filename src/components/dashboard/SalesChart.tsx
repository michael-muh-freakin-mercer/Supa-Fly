'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { axisMax } from '@/utils/DashboardStats';
import type { SalesSummary } from '@/utils/DashboardStats';
import { fromCents } from '@/utils/TripBooking';

const SERIES = [
  { key: 'totalCents', color: '#8b6cf0' },
  { key: 'commissionCents', color: '#b8991f' },
] as const;

/**
 * Draws a smooth path through points without overshooting them, in a 100 by 100 box.
 * @param values - Each point as a share of the axis, 0 to 1.
 * @returns The path data.
 */
const smoothPath = (values: number[]) => {
  const step = 100 / Math.max(values.length - 1, 1);

  return values
    .map((value, index) => {
      const y = 100 - value * 100;

      if (index === 0) {
        return `M0,${y}`;
      }

      const previousY = 100 - (values[index - 1] ?? 0) * 100;
      const x = index * step;

      // Flat handles at both ends keep the curve between its two points.
      return `C${x - step / 2},${previousY} ${x - step / 2},${y} ${x},${y}`;
    })
    .join(' ');
};

export const SalesChart = (props: { days: SalesSummary['perDay'] }) => {
  const t = useTranslations('SalesPanel');
  const format = useFormatter();
  const [active, setActive] = useState<number | null>(null);
  const labels = { totalCents: t('booked_series'), commissionCents: t('commission_series') };
  const max = axisMax(Math.max(...props.days.map((day) => day.totalCents)));
  const last = props.days.length - 1;
  const percentX = (index: number) => (index / Math.max(last, 1)) * 100;
  const activeDay = active === null ? undefined : props.days[active];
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
    <div className="mt-4">
      <ul className="flex justify-end gap-4 text-xs text-zinc-400">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: series.color }} />
            {labels[series.key]}
          </li>
        ))}
      </ul>

      <div className="mt-3 flex gap-3 text-xs text-zinc-500">
        <div className="flex h-52 w-12 flex-col justify-between text-right">
          {[1, 0.5, 0].map((share) => (
            <span key={share} className="-my-2">
              {money(max * share)}
            </span>
          ))}
        </div>

        <div className="relative h-52 flex-1 rounded has-focus-visible:outline-2 has-focus-visible:outline-violet-400">
          {[0, 50, 100].map((top) => (
            <span
              key={top}
              className="absolute inset-x-0 border-t border-white/10"
              style={{ top: `${top}%` }}
            />
          ))}

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="sales-wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8b6cf0" stopOpacity="0.3" />
                <stop offset="1" stopColor="#8b6cf0" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d={`${smoothPath(props.days.map((day) => day.totalCents / max))} L100,100 L0,100 Z`}
              fill="url(#sales-wash)"
            />
            {SERIES.map((series) => (
              <path
                key={series.key}
                d={smoothPath(props.days.map((day) => day[series.key] / max))}
                fill="none"
                stroke={series.color}
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {active !== null && activeDay && (
            <>
              <span
                className="absolute inset-y-0 w-px bg-white/60"
                style={{ left: `${percentX(active)}%` }}
              />
              {SERIES.map((series) => (
                <span
                  key={series.key}
                  className="absolute size-3 -translate-1/2 rounded-full ring-2 ring-[#121214]"
                  style={{
                    left: `${percentX(active)}%`,
                    top: `${100 - (activeDay[series.key] / max) * 100}%`,
                    backgroundColor: series.color,
                  }}
                />
              ))}
              <div
                className="pointer-events-none absolute top-0 z-10 rounded-xl bg-white px-3 py-2 whitespace-nowrap text-zinc-900"
                style={{
                  left: `${percentX(active)}%`,
                  translate: active > last / 2 ? 'calc(-100% - 8px)' : '8px',
                }}
              >
                <p className="text-zinc-500">{date(activeDay.day)}</p>
                {SERIES.map((series) => (
                  <p key={series.key} className="flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: series.color }}
                    />
                    {money(activeDay[series.key])}
                  </p>
                ))}
              </div>
            </>
          )}

          {/* An invisible slider on top, so the arrow keys move the readout too. */}
          <input
            type="range"
            min={0}
            max={last}
            value={active ?? last}
            aria-label={t('chart_label')}
            aria-valuetext={`${date(props.days[active ?? last]?.day ?? '')}: ${money(props.days[active ?? last]?.totalCents ?? 0)}`}
            className="absolute inset-0 z-20 size-full cursor-crosshair opacity-0"
            onChange={(event) => {
              setActive(Number(event.target.value));
            }}
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const share = (event.clientX - box.left) / box.width;
              setActive(Math.min(last, Math.max(0, Math.round(share * last))));
            }}
            onPointerLeave={() => {
              setActive(null);
            }}
            onBlur={() => {
              setActive(null);
            }}
          />
        </div>
      </div>

      <div className="mt-2 ml-15 flex justify-between text-xs text-zinc-500">
        {[0, Math.round(last / 2), last].map((index) => (
          <span key={index}>{date(props.days[index]?.day ?? '')}</span>
        ))}
      </div>
    </div>
  );
};
