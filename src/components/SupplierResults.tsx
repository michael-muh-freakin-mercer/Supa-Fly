import { getFormatter, getTranslations } from 'next-intl/server';
import { getNuitee } from '@/libs/NuiteeConnect';
import type { SupplierSearch } from '@/validations/SupplierSearchValidation';
import { FlightOffersTable } from './FlightOffersTable';
import { HotelOffersTable } from './HotelOffersTable';

const SHOWN = 10;

/**
 * Runs a search and measures how long it took.
 * @param run - The search.
 * @returns The offers and the time in seconds.
 */
const timed = async <T,>(run: () => Promise<{ offers: T[] }>) => {
  const started = performance.now();
  const { offers } = await run();

  return { offers, seconds: (performance.now() - started) / 1000 };
};

const ResultSection = (props: {
  title: string;
  note: string;
  error?: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-xl border border-slate-200 bg-white p-6">
    <h3 className="text-xl font-bold text-slate-900">{props.title}</h3>
    {props.error ? (
      <p className="mt-4 text-red-600">{props.error}</p>
    ) : (
      <>
        <p className="text-sm text-slate-500">{props.note}</p>
        {props.children}
      </>
    )}
  </section>
);

export const SupplierResults = async (props: { search: SupplierSearch }) => {
  const nuitee = getNuitee();

  if (!nuitee) {
    return null;
  }

  const t = await getTranslations('SupplierResults');
  const format = await getFormatter();
  const [flights, hotels] = await Promise.allSettled([
    timed(
      async () =>
        await nuitee.searchFlights({
          origin: props.search.from,
          destination: props.search.to,
          departureDate: props.search.depart,
          returnDate: props.search.return,
          adults: props.search.adults,
        }),
    ),
    timed(
      async () =>
        await nuitee.searchHotels({
          where: { iataCode: props.search.to },
          checkin: props.search.depart,
          checkout: props.search.return,
          adults: props.search.adults,
          marginPercent: props.search.margin,
        }),
    ),
  ]);

  const error = (result: PromiseSettledResult<unknown>) =>
    result.status === 'rejected'
      ? t('error', {
          message: result.reason instanceof Error ? result.reason.message : String(result.reason),
        })
      : undefined;
  const note = (result: PromiseSettledResult<{ offers: unknown[]; seconds: number }>) =>
    result.status === 'fulfilled'
      ? t('count', {
          shown: Math.min(SHOWN, result.value.offers.length),
          total: result.value.offers.length,
          seconds: format.number(result.value.seconds, { maximumFractionDigits: 1 }),
        })
      : '';

  return (
    <div className="space-y-6">
      <ResultSection title={t('flights_title')} note={note(flights)} error={error(flights)}>
        {flights.status === 'fulfilled' && flights.value.offers.length > 0 ? (
          <FlightOffersTable offers={flights.value.offers.slice(0, SHOWN)} />
        ) : (
          <p className="mt-4 text-slate-500">{t('empty')}</p>
        )}
      </ResultSection>

      <ResultSection title={t('hotels_title')} note={note(hotels)} error={error(hotels)}>
        {hotels.status === 'fulfilled' && hotels.value.offers.length > 0 ? (
          <HotelOffersTable offers={hotels.value.offers.slice(0, SHOWN)} />
        ) : (
          <p className="mt-4 text-slate-500">{t('empty')}</p>
        )}
      </ResultSection>
    </div>
  );
};
