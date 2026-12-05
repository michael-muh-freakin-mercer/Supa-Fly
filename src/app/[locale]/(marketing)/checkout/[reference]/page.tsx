import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { acceptNewPrice } from '@/actions/SiteCheckoutActions';
import { CheckoutTerms, heldPrice } from '@/components/site/CheckoutTerms';
import { DepartureBoard } from '@/components/site/DepartureBoard';
import { FinishHoldButton } from '@/components/site/FinishHoldButton';
import { PaymentForm } from '@/components/site/PaymentForm';
import { getPathname, Link, redirect } from '@/libs/I18nNavigation';
import { getNuitee, getNuiteeSetup } from '@/libs/NuiteeConnect';
import type { SiteLeg, SiteTrip } from '@/libs/SiteBooking';
import { bookLeg, getSiteTrip } from '@/libs/SiteBooking';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';
import { formatMoney } from '@/utils/SiteFormat';

type CheckoutPageProps = {
  params: Promise<{ locale: string; reference: string }>;
  searchParams: Promise<{ leg?: string; redirect_status?: string }>;
};

export async function generateMetadata(props: CheckoutPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'CheckoutPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

/**
 * Picks the leg the traveler pays next: the hotel first, then the flight once the hotel is booked.
 * @param trip - The trip.
 * @returns The leg, or undefined when neither is waiting for a card.
 */
const nextLeg = (trip: SiteTrip): SiteLeg | undefined => {
  if (trip.hotel?.status === 'held') {
    return 'hotel';
  }

  return trip.hotel?.status === 'booked' && trip.flight?.status === 'held' ? 'flight' : undefined;
};

// The two card forms, "Hotel · Flight", with the one to pay now drawn by the Payment SDK.
const PayStep = async (props: { trip: SiteTrip; locale: string; cardFailed: boolean }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'CheckoutPage' });
  const leg = nextLeg(props.trip);
  const item = leg ? props.trip[leg] : undefined;

  return (
    <section aria-labelledby="pay-title" className="space-y-5">
      <h2 id="pay-title" className="font-display text-3xl font-bold uppercase">
        {t('pay_title')}
      </h2>
      <ol className="flex gap-3 font-display text-lg font-semibold uppercase">
        {(['hotel', 'flight'] as const).map((step, index) => (
          <li
            key={step}
            aria-current={step === leg ? 'step' : undefined}
            className={step === leg ? 'text-spin' : 'text-dim'}
          >
            {index + 1}. {t(`step_${step}`)}
            {props.trip[step]?.status === 'booked' ? ` · ${t('step_done')}` : ''}
          </li>
        ))}
      </ol>
      {props.cardFailed && (
        <p role="alert" className="text-signal">
          {t('card_failed')}
        </p>
      )}
      {leg === 'flight' && <p>{t('hotel_booked_pay_flight')}</p>}
      {leg && item?.secretKey ? (
        <>
          <p className="text-sm text-dim">{t(`pay_${leg}_line`)}</p>
          <PaymentForm
            formId={`pay-${leg}`}
            publicKey={props.trip.mode}
            secretKey={item.secretKey}
            returnPath={getPathname({
              href: { pathname: `/checkout/${props.trip.reference}`, query: { leg } },
              locale: props.locale,
            })}
          />
          {props.trip.mode === 'sandbox' && (
            <p className="font-data text-sm text-dim">{t('sandbox_card')}</p>
          )}
        </>
      ) : (
        <p>
          {t('still_booking')}{' '}
          <Link href={`/checkout/${props.trip.reference}`} className="text-spin underline">
            {t('refresh')}
          </Link>
        </p>
      )}
    </section>
  );
};

// Asks the traveler to accept a higher total, or a different hotel, before any card form shows.
const PriceConfirm = async (props: { trip: SiteTrip; locale: string }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'CheckoutPage' });
  const quoted = props.trip.details.price;
  const held = heldPrice(props.trip);
  const money = (cents: number) =>
    formatMoney(cents, { currency: quoted.currency, locale: props.locale });
  const hotelChanged =
    props.trip.details.heldHotel?.hotelId !== props.trip.details.hotels[0]?.hotelId;

  return (
    <section aria-labelledby="confirm-title" className="space-y-4">
      <h2 id="confirm-title" className="font-display text-3xl font-bold uppercase">
        {t('confirm_title')}
      </h2>
      {hotelChanged && (
        <p>{t('confirm_hotel_changed', { hotel: props.trip.details.heldHotel?.name ?? '' })}</p>
      )}
      {held && (
        <p className="font-data text-lg">
          {t('confirm_price', { quoted: money(quoted.totalCents), held: money(held.totalCents) })}
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        <form action={acceptNewPrice.bind(null, props.trip.reference)}>
          <button type="submit" className={BUTTON_CLASS}>
            {t('confirm_accept')}
          </button>
        </form>
        <Link href="/trips" className={QUIET_BUTTON_CLASS}>
          {t('confirm_decline')}
        </Link>
      </div>
    </section>
  );
};

// Checkout for one trip, from where it stands: finishing a hold, confirming a price change, or the terms and the
// card forms.
const CheckoutView = async (props: { trip: SiteTrip; locale: string; cardFailed: boolean }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'CheckoutPage' });
  const status = props.trip.siteStatus;

  if (status === 'booked' || status === 'cancelled' || status === 'needs_attention') {
    redirect({ href: `/trips/${props.trip.reference}`, locale: props.locale });
  }

  if (getNuiteeSetup().state !== props.trip.mode) {
    return <p role="alert">{t('unavailable')}</p>;
  }

  if (status === 'released') {
    return (
      <div className="space-y-4">
        <p>{t('released')}</p>
        <Link href="/start" className={BUTTON_CLASS}>
          {t('build_again')}
        </Link>
      </div>
    );
  }

  if (status === 'holding') {
    return (
      <div className="space-y-4">
        <p>{t('hold_unfinished')}</p>
        <FinishHoldButton reference={props.trip.reference} />
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_28rem]">
      <CheckoutTerms trip={props.trip} />
      {status === 'confirm_price' ? (
        <PriceConfirm trip={props.trip} locale={props.locale} />
      ) : (
        <PayStep trip={props.trip} locale={props.locale} cardFailed={props.cardFailed} />
      )}
    </div>
  );
};

// Books the leg the traveler just paid, then shows checkout again: the next card form, or the trip.
const BookPaidLeg = async (props: { reference: string; leg: SiteLeg; locale: string }) => {
  const nuitee = getNuitee();
  const before = await getSiteTrip(props.reference);
  const trip =
    nuitee && before?.mode === nuitee.state
      ? await bookLeg({ nuitee, reference: props.reference, leg: props.leg })
      : before;

  if (!trip) {
    notFound();
  }

  return (
    <CheckoutView
      trip={trip}
      locale={props.locale}
      // Nuitee said the payment didn't go through: the same form shows again.
      cardFailed={trip[props.leg]?.status === 'held'}
    />
  );
};

// The board shown while a paid leg books.
const BookingBoard = async (props: { leg: SiteLeg; locale: string }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'CheckoutPage' });

  return (
    <DepartureBoard
      caption={t('booking_caption')}
      rows={[
        {
          key: props.leg,
          label: t(`step_${props.leg}`),
          value: t('booking_value'),
          status: t('booking_status'),
          done: false,
        },
      ]}
    />
  );
};

export default async function CheckoutPage(props: CheckoutPageProps) {
  const { locale, reference } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'CheckoutPage' });
  const trip = await getSiteTrip(reference);

  if (!trip) {
    notFound();
  }

  const leg = query.leg === 'hotel' || query.leg === 'flight' ? query.leg : undefined;
  const cardFailed = query.redirect_status === 'failed';

  return (
    <div className="space-y-8">
      <div>
        <p className="field-label text-spin">{t('kicker')}</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold uppercase">
          {trip.details.place.city}
        </h1>
      </div>
      {leg && !cardFailed ? (
        <Suspense fallback={<BookingBoard leg={leg} locale={locale} />}>
          <BookPaidLeg reference={reference} leg={leg} locale={locale} />
        </Suspense>
      ) : (
        <CheckoutView trip={trip} locale={locale} cardFailed={cardFailed} />
      )}
    </div>
  );
}
