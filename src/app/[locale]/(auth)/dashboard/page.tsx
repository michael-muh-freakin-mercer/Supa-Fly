import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FunnelPanel } from '@/components/FunnelPanel';
import { KillSwitchPanel } from '@/components/KillSwitchPanel';
import { WaitlistPanel } from '@/components/WaitlistPanel';
import { requireAdmin } from '@/libs/Admin';
import { isSpinTripConnected } from '@/libs/SpinTrip';

export default async function DashboardPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({
    locale,
    namespace: 'DashboardPage',
  });

  if (!isSpinTripConnected()) {
    return <p className="py-8 text-slate-500">{t('not_connected')}</p>;
  }

  return (
    <div className="space-y-6 py-8">
      <KillSwitchPanel />
      <WaitlistPanel />
      <FunnelPanel />
    </div>
  );
}
