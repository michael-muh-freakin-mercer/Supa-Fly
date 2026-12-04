import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { formatDay } from '@/utils/SiteFormat';
import type { SitePackage } from '@/utils/SitePackage';
import { FlightSummary } from './FlightSummary';
import { LegTermsList } from './LegTermsList';
import { PriceBlock } from './PriceBlock';

// A titled block of a package: a small caps label over its content.
const Section = (props: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-rule pt-4">
    <h2 className="field-label text-dim">{props.title}</h2>
    <div className="mt-2">{props.children}</div>
  </section>
);

// Everything in one package: the price first, then where and when, the flight, the hotel, things to do and each
// leg's terms.
export const PackageDetails = (props: { pkg: SitePackage }) => {
  const t = useTranslations('PackageDetails');
  const locale = useLocale();
  const { pkg } = props;
  const [hotel] = pkg.hotels;
  const thingsToDo = [...pkg.dayIdeas, ...pkg.acts, ...pkg.eves];

  return (
    <div className="space-y-6">
      <PriceBlock price={pkg.price} />

      <Section title={t('when')}>
        <p className="font-data">
          {t('dates', {
            checkin: formatDay(pkg.checkin, locale),
            checkout: formatDay(pkg.checkout, locale),
            nights: pkg.nights,
          })}
        </p>
        <p className="text-sm text-dim">{t('travelers', { count: pkg.adults })}</p>
      </Section>

      <Section title={t('flight')}>
        <FlightSummary flight={pkg.flight} />
      </Section>

      {hotel && (
        <Section title={t('hotel')}>
          <div className="flex gap-4">
            {hotel.photo && (
              <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded sm:w-40">
                <Image src={hotel.photo} alt="" fill unoptimized className="object-cover" />
              </div>
            )}
            <div>
              <p className="font-display text-xl font-semibold uppercase">{hotel.name}</p>
              <p className="font-data text-sm text-dim">
                {hotel.stars ? t('stars', { stars: hotel.stars }) : null}
                {hotel.stars && hotel.rating ? ' · ' : null}
                {hotel.rating ? t('rating', { rating: hotel.rating.toFixed(1) }) : null}
              </p>
              <p className="mt-1 text-sm">
                {[hotel.roomName, hotel.board].filter(Boolean).join(' · ')}
              </p>
              {pkg.pick?.hotelFull && (
                <p className="mt-1 text-sm text-dim">{t('pick_hotel_full')}</p>
              )}
            </div>
          </div>
        </Section>
      )}

      {thingsToDo.length > 0 && (
        <Section title={t('things_to_do')}>
          <ul className="list-inside list-disc space-y-1 text-sm marker:text-spin">
            {thingsToDo.map((thing) => (
              <li key={thing}>{thing}</li>
            ))}
          </ul>
        </Section>
      )}

      {hotel && (
        <Section title={t('terms')}>
          <LegTermsList hotel={hotel} flight={pkg.flight} timeZone={pkg.place.timeZone} />
        </Section>
      )}
    </div>
  );
};
