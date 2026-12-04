import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/libs/I18nNavigation';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { formatDay } from '@/utils/SiteFormat';
import type { SitePackage } from '@/utils/SitePackage';
import { PriceBlock } from './PriceBlock';
import { WhyLine } from './WhyLine';

// One built trip on the results: the place, why it fits, the all-in price, the flight and hotel in a line each, and
// the way in to book it.
export const BuiltTripCard = (props: { pkg: SitePackage; href: string }) => {
  const t = useTranslations('BuiltTripCard');
  const locale = useLocale();
  const [hotel] = props.pkg.hotels;
  const { place, flight } = props.pkg;

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-rule bg-panel">
      {place.photo && (
        <div className="relative aspect-[3/2]">
          <Image
            src={place.photo}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, 100vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-4 p-4">
        {place.photoCredit && (
          <p className="-mt-2 text-xs text-dim">
            {t('photo_credit', { credit: place.photoCredit })}
          </p>
        )}
        <div>
          <p className="field-label text-spin">{place.region}</p>
          <h2 className="font-display text-4xl leading-none font-bold uppercase">{place.city}</h2>
          <p className="mt-1 font-data text-sm text-dim">
            {t('dates', {
              checkin: formatDay(props.pkg.checkin, locale),
              checkout: formatDay(props.pkg.checkout, locale),
              nights: props.pkg.nights,
            })}
          </p>
        </div>
        {props.pkg.why && (
          <WhyLine why={props.pkg.why} city={place.city} checkin={props.pkg.checkin} />
        )}
        <PriceBlock price={props.pkg.price} size="small" />
        <dl className="grid grid-cols-[4.5rem_1fr] gap-y-1 text-sm">
          <dt className="field-label self-center">{t('flight')}</dt>
          <dd>
            {t('flight_line', {
              carrier: flight.carrier,
              stops: Math.max(flight.outbound.stops, flight.inbound?.stops ?? 0),
            })}
          </dd>
          <dt className="field-label self-center">{t('hotel')}</dt>
          <dd>
            {hotel?.stars ? t('hotel_line', { name: hotel.name, stars: hotel.stars }) : hotel?.name}
          </dd>
        </dl>
        <Link href={props.href} className={`${BUTTON_CLASS} mt-auto`}>
          {t('cta')}
        </Link>
      </div>
    </article>
  );
};
