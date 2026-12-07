import { getFormatter, getTranslations } from 'next-intl/server';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import type { countFunnelVisitors, FunnelStep } from '@/utils/SpinTripStats';

export const FunnelPanel = async (props: {
  steps: ReturnType<typeof countFunnelVisitors>;
  days: number;
  className?: string;
}) => {
  const t = await getTranslations('FunnelPanel');
  const format = await getFormatter();

  const labels: Record<FunnelStep, string> = {
    landing_view: t('step_landing_view'),
    demo_click: t('step_demo_click'),
    app_open: t('step_app_open'),
    guardrails_done: t('step_guardrails_done'),
    spin_start: t('step_spin_start'),
    reveal: t('step_reveal'),
    waitlist_join: t('step_waitlist_join'),
  };

  return (
    <DashboardCard title={t('title', { days: props.days })} className={props.className}>
      <p className="mt-1 text-xs text-zinc-500">{t('description')}</p>

      <table className="mt-3 w-full text-left text-sm">
        <thead className="sr-only">
          <tr>
            <th>{t('step_column')}</th>
            <th>{t('visitors_column')}</th>
            <th colSpan={2}>{t('share_column')}</th>
          </tr>
        </thead>
        <tbody>
          {props.steps.map((step) => (
            <tr key={step.step}>
              <td className="py-1.5 pr-3 text-zinc-300">{labels[step.step]}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">
                {format.number(step.visitors)}
              </td>
              <td className="w-1/2 py-1.5" aria-hidden="true">
                <span className="block h-4 overflow-hidden rounded-full bg-[repeating-linear-gradient(60deg,rgb(255_255_255/0.12)_0_1px,transparent_1px_6px)]">
                  <span
                    className="block h-full rounded-full bg-[#8b6cf0]"
                    style={{ width: `${Math.min(step.shareOfLanding ?? 0, 1) * 100}%` }}
                  />
                </span>
              </td>
              <td className="w-14 py-1.5 text-right text-xs text-zinc-400 tabular-nums">
                {step.shareOfLanding === null
                  ? '–'
                  : format.number(step.shareOfLanding, { style: 'percent' })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardCard>
  );
};
