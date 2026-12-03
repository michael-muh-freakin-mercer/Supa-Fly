import { getTranslations } from 'next-intl/server';
import { getNuiteeSetup } from '@/libs/NuiteeConnect';

const STATE_COLOR = {
  sandbox: 'text-emerald-600',
  live: 'text-red-600',
  off: 'text-amber-600',
  live_key_missing: 'text-amber-600',
} as const;

export const NuiteeStatusPanel = async () => {
  const t = await getTranslations('NuiteeStatusPanel');
  const { state } = getNuiteeSetup();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title')}</h3>
      <p className={`mt-4 text-lg font-semibold ${STATE_COLOR[state]}`}>{t(state)}</p>
      <p className="text-sm text-slate-500">{t(`${state}_note`)}</p>
    </section>
  );
};
