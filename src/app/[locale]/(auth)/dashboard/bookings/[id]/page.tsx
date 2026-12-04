import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { TripItemCard } from '@/components/TripItemCard';
import { requireAdmin } from '@/libs/Admin';
import { Link } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import { getTrip } from '@/libs/TripBooking';

export default async function BookingPage(props: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const tripId = Number(id);
  const trip = Number.isInteger(tripId) ? await getTrip(tripId) : undefined;

  if (!trip) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'BookingPage' });
  const format = await getFormatter();
  const tMode = await getTranslations({ locale, namespace: 'NuiteeStatusPanel' });
  const nuitee = getNuitee();

  return (
    <div className="space-y-6 py-8">
      <Link href="/dashboard/bookings/" className="text-indigo-600 hover:text-indigo-800">
        {t('back_link')}
      </Link>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-xl font-bold text-slate-900">
          {t('title', { id: trip.id, traveler: trip.travelerName })}
        </h3>
        <p className="text-slate-500">
          {trip.travelerEmail} · {tMode(trip.mode)} ·{' '}
          {format.dateTime(trip.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
        <p className="font-mono text-xs text-slate-400">
          {t('reference', { reference: trip.reference })}
        </p>
      </section>
      {trip.items.map((item) => (
        <TripItemCard key={item.id} item={item} nuitee={nuitee} mode={trip.mode} />
      ))}
    </div>
  );
}
