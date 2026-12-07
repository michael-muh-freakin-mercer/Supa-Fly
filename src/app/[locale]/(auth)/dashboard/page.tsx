import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SalesPanel } from '@/components/dashboard/SalesPanel';
import { TripsPanel } from '@/components/dashboard/TripsPanel';
import { FunnelPanel } from '@/components/FunnelPanel';
import { KillSwitchPanel } from '@/components/KillSwitchPanel';
import { WaitlistPanel } from '@/components/WaitlistPanel';
import { requireAdmin } from '@/libs/Admin';
import { listSales } from '@/libs/DashboardSales';
import { getNuitee } from '@/libs/NuiteeConnect';
import { getFunnelEvents, getKillSwitch, getWaitlist, isSpinTripConnected } from '@/libs/SpinTrip';
import { SALES_RANGES, summarizeSales } from '@/utils/DashboardStats';
import { countFunnelVisitors } from '@/utils/SpinTripStats';

const FUNNEL_DAYS = 30;

/**
 * Reads what the SpinTrip cards show.
 * @returns The kill switch, the funnel and the waitlist.
 */
const readSpinTrip = async () => {
  const [killSwitch, events, waitlist] = await Promise.all([
    getKillSwitch(),
    getFunnelEvents(FUNNEL_DAYS),
    getWaitlist(),
  ]);

  return { killSwitch, steps: countFunnelVisitors(events), waitlist };
};

export default async function DashboardPage(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({ locale, namespace: 'DashboardPage' });

  const params = await props.searchParams;
  const range = params.range === 'week' || params.range === 'quarter' ? params.range : 'month';
  const days = SALES_RANGES[range];
  const today = new Date();
  const mode = getNuitee()?.state ?? 'sandbox';
  const [sales, spinTrip] = await Promise.all([
    listSales({ mode, since: new Date(today.getTime() - days * 2 * 86_400_000) }),
    isSpinTripConnected() ? readSpinTrip() : null,
  ]);
  const summary = summarizeSales(sales, { days, today });

  return (
    <div className="grid gap-3 lg:grid-cols-12">
      <SalesPanel sales={summary} range={range} mode={mode} className="lg:col-span-8" />
      <TripsPanel days={summary.perDay} trips={summary.trips} className="lg:col-span-4" />
      {spinTrip ? (
        <>
          <KillSwitchPanel killSwitch={spinTrip.killSwitch} className="lg:col-span-3" />
          <FunnelPanel steps={spinTrip.steps} days={FUNNEL_DAYS} className="lg:col-span-6" />
          <WaitlistPanel rows={spinTrip.waitlist} className="lg:col-span-3" />
        </>
      ) : (
        <p className="text-zinc-400 lg:col-span-12">{t('not_connected')}</p>
      )}
    </div>
  );
}
