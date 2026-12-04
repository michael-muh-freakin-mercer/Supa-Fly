import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { getPathname } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import type { FlightOffer } from '@/utils/NuiteeConnect';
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

/**
 * Picks the flights to show: the cheapest ones. In the sandbox only Nuitee Air books, so its cheapest offer comes
 * first even when it isn't among the cheapest (SpinTrip docs/DECISIONS.md, D-004).
 * @param offers - Every offer, cheapest first.
 * @param isSandbox - Whether the hub is on the sandbox.
 * @returns The offers to show.
 */
const shownFlights = (offers: FlightOffer[], isSandbox: boolean) => {
  const cheapest = offers.slice(0, SHOWN);
  const bookable = isSandbox ? offers.find((offer) => offer.carrier.startsWith('Nuit')) : undefined;

  return bookable && !cheapest.includes(bookable)
    ? [bookable, ...cheapest.slice(0, SHOWN - 1)]
    : cheapest;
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

  const hasOffers = [flights, hotels].some(
    (result) => result.status === 'fulfilled' && result.value.offers.length > 0,
  );

  // A plain GET form: picking offers costs no new search, and the booking page holds them fresh.
  return (
    <form
      method="get"
      action={getPathname({ href: '/dashboard/suppliers/book', locale: await getLocale() })}
      className="space-y-6"
    >
      <input type="hidden" name="adults" value={props.search.adults} />

      <ResultSection title={t('flights_title')} note={note(flights)} error={error(flights)}>
        {flights.status === 'fulfilled' && flights.value.offers.length > 0 ? (
          <>
            {nuitee.state === 'sandbox' && (
              <p className="text-sm text-amber-700">{t('sandbox_airline_note')}</p>
            )}
            <FlightOffersTable
              offers={shownFlights(flights.value.offers, nuitee.state === 'sandbox')}
            />
          </>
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

      {hasOffers && (
        <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <p className="mr-auto text-sm text-slate-500">{t('pick_note')}</p>
          <button
            type="reset"
            className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:text-slate-900"
          >
            {t('clear_button')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            {t('review_button')}
          </button>
        </div>
      )}
    </form>
  );
};
