import { useLocale, useTranslations } from 'next-intl';
import type { SiteTrip } from '@/libs/SiteBooking';
import { allInPrice } from '@/utils/Pricing';
import { formatDay } from '@/utils/SiteFormat';
import { FlightSummary } from './FlightSummary';
import { LegTermsList } from './LegTermsList';
import { PriceBlock } from './PriceBlock';

/**
 * Reads a held trip's price from its two holds.
 * @param trip - The trip, with both legs held.
 * @returns The all-in price, or undefined while a leg is missing.
 */
export const heldPrice = (trip: SiteTrip) =>
  trip.flight && trip.hotel
    ? allInPrice({
        flightTotal: trip.flight.totalCents / 100,
        hotelTotal: trip.hotel.totalCents / 100,
        payAtHotel: trip.hotel.payAtHotel ?? [],
        travelers: trip.details.adults,
        currency: trip.hotel.currency,
      })
    : undefined;

// Everything the traveler agrees to before the card form: the total and its split, the dates and nights, the
// flights, the room and board, each leg's cancellation terms, what isn't included, and that the card is charged twice.
export const CheckoutTerms = (props: { trip: SiteTrip }) => {
  const t = useTranslations('CheckoutTerms');
  const locale = useLocale();
  const pkg = props.trip.details;
  const hotel = pkg.heldHotel ?? pkg.hotels[0];
  const price = heldPrice(props.trip);

  return (
    <section aria-labelledby="terms-title" className="space-y-5">
      <h2 id="terms-title" className="font-display text-3xl font-bold uppercase">
        {t('title')}
      </h2>
      {price && <PriceBlock price={price} />}
      <dl className="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 border-t border-rule pt-4 text-sm">
        <dt className="field-label pt-0.5 text-dim">{t('where')}</dt>
        <dd>
          {pkg.place.city}, {pkg.place.region}
        </dd>
        <dt className="field-label pt-0.5 text-dim">{t('when')}</dt>
        <dd className="font-data">
          {t('dates', {
            checkin: formatDay(pkg.checkin, locale),
            checkout: formatDay(pkg.checkout, locale),
            nights: pkg.nights,
          })}
        </dd>
        <dt className="field-label pt-0.5 text-dim">{t('hotel')}</dt>
        <dd>
          {hotel?.name}
          <span className="block text-dim">
            {[hotel?.roomName, hotel?.board].filter(Boolean).join(' · ')}
          </span>
        </dd>
      </dl>
      <div className="border-t border-rule pt-4">
        <FlightSummary flight={pkg.flight} />
      </div>
      {hotel && (
        <div className="border-t border-rule pt-4">
          <h3 className="field-label mb-2 text-dim">{t('cancel_terms')}</h3>
          <LegTermsList hotel={hotel} flight={pkg.flight} timeZone={pkg.place.timeZone} />
        </div>
      )}
      <p className="border-t border-rule pt-4 text-sm text-dim">{t('not_included')}</p>
      <p className="text-sm">{t('charged_twice')}</p>
    </section>
  );
};
