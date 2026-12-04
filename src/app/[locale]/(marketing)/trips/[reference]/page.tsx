import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { heldPrice } from '@/components/site/CheckoutTerms';
import { FlightSummary } from '@/components/site/FlightSummary';
import { LegTermsList } from '@/components/site/LegTermsList';
import { PriceBlock } from '@/components/site/PriceBlock';
import { Link } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import type { SiteTrip } from '@/libs/SiteBooking';
import { getSiteTrip } from '@/libs/SiteBooking';
import { BUTTON_CLASS, SITE_LINKS } from '@/utils/SiteConfig';
import { formatDay, formatMoney } from '@/utils/SiteFormat';

type TripPageProps = {
  params: Promise<{ locale: string; reference: string }>;
};

export async function generateMetadata(props: TripPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'TripPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

/**
 * Reads the booked hotel's details from Nuitee, for its address, photo and check-in times.
 * @param trip - The trip.
 * @returns The details, or null when Nuitee doesn't answer or the site runs on the other mode.
 */
const readHotelDetails = async (trip: SiteTrip) => {
  const nuitee = getNuitee();
  const hotelId = trip.details.heldHotel?.hotelId;

  return nuitee?.state === trip.mode && hotelId
    ? await nuitee.getHotel(hotelId).catch(() => null)
    : null;
};

// The line at the top of the trip page: where the trip stands, in plain words.
const StatusLine = async (props: { trip: SiteTrip; locale: string }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'TripPage' });
  const { trip } = props;
  const { city } = trip.details.place;
  const refund = trip.hotel?.refundCents;
  const refundLine =
    refund === null || refund === undefined
      ? t('refund_pending')
      : t('refund_amount', {
          amount: formatMoney(refund, {
            currency: trip.hotel?.currency ?? 'USD',
            locale: props.locale,
          }),
        });

  if (trip.siteStatus === 'booked') {
    return (
      <>
        <p className="mt-4 max-w-xl text-lg">{t('booked_body', { city })}</p>
        <p className="scrawl mt-4 text-3xl">{t('booked_scrawl', { city })}</p>
      </>
    );
  }

  if (trip.siteStatus === 'cancelled') {
    return <p className="mt-4 max-w-xl text-lg">{t('cancelled_body', { refund: refundLine })}</p>;
  }

  if (trip.siteStatus === 'needs_attention') {
    return (
      <p className="mt-4 max-w-xl text-lg">
        {trip.hotel?.status === 'cancelled'
          ? t('flight_failed_body', { refund: refundLine })
          : t('checking_body')}
      </p>
    );
  }

  const paying = trip.siteStatus === 'paying';

  return (
    <div className="mt-4 max-w-xl space-y-4">
      <p className="text-lg">{paying ? t('paying_body') : t('not_paid_body')}</p>
      <Link href={`/checkout/${trip.reference}`} className={BUTTON_CLASS}>
        {paying ? t('paying_cta') : t('not_paid_cta')}
      </Link>
    </div>
  );
};

// A titled block of the trip page.
const Block = (props: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-rule pt-4">
    <h2 className="field-label text-dim">{props.title}</h2>
    <div className="mt-3">{props.children}</div>
  </section>
);

// The hotel's times and codes: check-in and check-out, and its confirmation code and booking id once booked.
const HotelCodes = async (props: {
  trip: SiteTrip;
  details: Awaited<ReturnType<typeof readHotelDetails>>;
}) => {
  const t = await getTranslations('TripPage');
  const checkin = props.details?.checkinFrom;
  const checkout = props.details?.checkoutBy;
  const booked = props.trip.hotel?.status === 'booked' ? props.trip.hotel : undefined;

  return (
    <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1 font-data text-sm">
      <dt className="text-dim">{t('check_in')}</dt>
      <dd>{checkin ? t('from_time', { time: checkin }) : t('ask_hotel')}</dd>
      <dt className="text-dim">{t('check_out')}</dt>
      <dd>{checkout ? t('by_time', { time: checkout }) : t('ask_hotel')}</dd>
      <dt className="text-dim">{t('hotel_confirmation')}</dt>
      <dd>{booked?.confirmation ?? t('not_yet')}</dd>
      <dt className="text-dim">{t('booking_id')}</dt>
      <dd>{booked?.bookingId ?? t('not_yet')}</dd>
    </dl>
  );
};

// The hotel: its photo, name, address, room and board, then its times and codes.
const HotelBlock = async (props: {
  trip: SiteTrip;
  details: Awaited<ReturnType<typeof readHotelDetails>>;
}) => {
  const t = await getTranslations('TripPage');
  const hotel = props.trip.details.heldHotel ?? props.trip.details.hotels[0];
  const photo = props.details?.photo ?? hotel?.photo;

  return (
    <Block title={t('hotel')}>
      <div className="flex gap-4">
        {photo && (
          <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded sm:w-40">
            <Image src={photo} alt="" fill unoptimized className="object-cover" />
          </div>
        )}
        <div className="text-sm">
          <p className="font-display text-xl font-semibold uppercase">
            {props.details?.name ?? hotel?.name}
          </p>
          {props.details?.address && <p className="text-dim">{props.details.address}</p>}
          <p className="mt-1">{[hotel?.roomName, hotel?.board].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <HotelCodes trip={props.trip} details={props.details} />
    </Block>
  );
};

export default async function TripPage(props: TripPageProps) {
  const { locale, reference } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'TripPage' });
  const trip = await getSiteTrip(reference);

  if (!trip) {
    notFound();
  }

  const pkg = trip.details;
  const hotel = pkg.heldHotel ?? pkg.hotels[0];
  const details = await readHotelDetails(trip);
  const price = heldPrice(trip);
  const thingsToDo = [...pkg.dayIdeas, ...pkg.acts, ...pkg.eves];

  return (
    <article className="space-y-8">
      <header>
        <p className="field-label text-spin">
          {trip.siteStatus === 'booked'
            ? t('booked_kicker', { city: pkg.place.city })
            : t('kicker')}
        </p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold uppercase sm:text-7xl">
          {pkg.place.city}
        </h1>
        <p className="mt-2 font-data text-dim">
          {t('dates', {
            checkin: formatDay(pkg.checkin, locale),
            checkout: formatDay(pkg.checkout, locale),
            nights: pkg.nights,
          })}
        </p>
        <StatusLine trip={trip} locale={locale} />
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        <Block title={t('flight')}>
          <FlightSummary flight={pkg.flight} />
          <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1 font-data text-sm">
            <dt className="text-dim">{t('pnr')}</dt>
            <dd>{trip.flight?.status === 'booked' ? trip.flight.confirmation : t('not_yet')}</dd>
          </dl>
        </Block>

        <HotelBlock trip={trip} details={details} />
      </div>

      {thingsToDo.length > 0 && (
        <Block title={t('things_to_do')}>
          <ul className="list-inside list-disc space-y-1 marker:text-spin">
            {thingsToDo.map((thing) => (
              <li key={thing}>{thing}</li>
            ))}
          </ul>
        </Block>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        {price && (
          <Block title={t('amounts')}>
            <PriceBlock price={price} size="small" />
            <p className="mt-2 text-sm text-dim">{t('charged_twice')}</p>
          </Block>
        )}
        {hotel && (
          <Block title={t('terms')}>
            <LegTermsList hotel={hotel} flight={pkg.flight} timeZone={pkg.place.timeZone} />
          </Block>
        )}
      </div>

      <Block title={t('help')}>
        <p>
          {t.rich('support', {
            email: (chunks) => (
              <a
                href={`mailto:${SITE_LINKS.support}?subject=${reference}`}
                className="text-spin underline"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
        <p className="mt-1 font-data text-sm text-dim">{t('reference', { reference })}</p>
      </Block>
    </article>
  );
}
