import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { requireAdmin } from '@/libs/Admin';
import { Link } from '@/libs/I18nNavigation';
import { listTrips } from '@/libs/TripBooking';
import { fromCents } from '@/utils/TripBooking';

export default async function BookingsPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({ locale, namespace: 'BookingsPage' });
  const format = await getFormatter();
  const tItem = await getTranslations({ locale, namespace: 'TripItemCard' });
  const tMode = await getTranslations({ locale, namespace: 'NuiteeStatusPanel' });
  const trips = await listTrips();

  return (
    <section className="my-8 rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title')}</h3>
      {trips.length === 0 ? (
        <p className="mt-4 text-slate-500">{t('empty')}</p>
      ) : (
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 font-medium">{t('trip_column')}</th>
              <th className="py-1 font-medium">{t('traveler_column')}</th>
              <th className="py-1 font-medium">{t('items_column')}</th>
              <th className="py-1 text-right font-medium">{t('total_column')}</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((trip) => (
              <tr key={trip.id} className="border-t border-slate-100 align-top">
                <td className="py-2">
                  <Link
                    href={`/dashboard/bookings/${trip.id}`}
                    className="font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    {t('trip_link', { id: trip.id })}
                  </Link>
                  {trip.createdBy === 'site' && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">
                      {t('site_label')}
                    </span>
                  )}
                  {trip.siteStatus === 'needs_attention' && (
                    <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">
                      {t('needs_attention')}
                    </span>
                  )}
                  <span className="block text-xs text-slate-500">
                    {tMode(trip.mode)} · {format.dateTime(trip.createdAt, { dateStyle: 'medium' })}
                  </span>
                </td>
                <td className="py-2">{trip.travelerName}</td>
                <td className="py-2">
                  {trip.items.map((item) => (
                    <span key={item.id} className="block">
                      {item.summary} ·{' '}
                      <span className="text-slate-500">{tItem(`status_${item.status}`)}</span>
                    </span>
                  ))}
                </td>
                <td className="py-2 text-right font-semibold">
                  {trip.items.map((item) => (
                    <span key={item.id} className="block">
                      {format.number(fromCents(item.totalCents), {
                        style: 'currency',
                        currency: item.currency,
                      })}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
