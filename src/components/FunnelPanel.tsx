import { getFormatter, getTranslations } from 'next-intl/server';
import { getFunnelEvents } from '@/libs/SpinTrip';
import type { FunnelStep } from '@/utils/SpinTripStats';
import { countFunnelVisitors } from '@/utils/SpinTripStats';

const DAYS = 30;

export const FunnelPanel = async () => {
  const t = await getTranslations('FunnelPanel');
  const format = await getFormatter();
  const steps = countFunnelVisitors(await getFunnelEvents(DAYS));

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
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title', { days: DAYS })}</h3>
      <p className="text-sm text-slate-500">{t('description')}</p>

      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-slate-500">
          <tr>
            <th className="py-1 font-medium">{t('step_column')}</th>
            <th className="py-1 text-right font-medium">{t('visitors_column')}</th>
            <th className="w-2/5 py-1 pl-4 font-medium">{t('share_column')}</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <tr key={step.step} className="border-t border-slate-100">
              <td className="py-2">{labels[step.step]}</td>
              <td className="py-2 text-right">{format.number(step.visitors)}</td>
              <td className="py-2 pl-4">
                {step.shareOfLanding === null ? (
                  <span className="text-slate-400">–</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="h-2 flex-1 rounded bg-slate-100">
                      <span
                        className="block h-2 rounded bg-indigo-500"
                        style={{ width: `${Math.min(step.shareOfLanding, 1) * 100}%` }}
                      />
                    </span>
                    <span className="w-12 text-right">
                      {format.number(step.shareOfLanding, { style: 'percent' })}
                    </span>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
