import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { Link } from '@/libs/I18nNavigation';
import { listSiteTrips } from '@/libs/SiteBooking';
import { readRememberedTrips } from '@/libs/SiteCookies';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { formatDay } from '@/utils/SiteFormat';

type YourTripsPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: YourTripsPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'YourTripsPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function YourTripsPage(props: YourTripsPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'YourTripsPage' });
  const trips = await listSiteTrips(readRememberedTrips(await cookies()));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-5xl font-bold uppercase">{t('title')}</h1>
      <p className="text-dim">{t('saved_here')}</p>
      {trips.length === 0 ? (
        <div className="space-y-4">
          <p>{t('empty')}</p>
          <Link href="/start" className={BUTTON_CLASS}>
            {t('empty_cta')}
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {trips.map((trip) => (
            <li key={trip.reference}>
              <Link
                href={`/trips/${trip.reference}`}
                className="flex min-h-16 flex-wrap items-center justify-between gap-2 py-3 hover:text-spin"
              >
                <span className="font-display text-2xl font-semibold uppercase">
                  {trip.details.place.city}
                </span>
                <span className="font-data text-sm text-dim">
                  {formatDay(trip.details.checkin, locale)} · {t(`status_${trip.siteStatus}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
