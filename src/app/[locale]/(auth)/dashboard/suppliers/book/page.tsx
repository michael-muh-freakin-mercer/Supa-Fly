import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HeldFlightCard, HeldHotelCard } from '@/components/HeldTrip';
import type { HeldHotel } from '@/components/HeldTrip';
import { NuiteeStatusPanel } from '@/components/NuiteeStatusPanel';
import { TripBookingForm } from '@/components/TripBookingForm';
import { requireAdmin } from '@/libs/Admin';
import { Link } from '@/libs/I18nNavigation';
import type { NuiteeClient } from '@/libs/NuiteeConnect';
import { getNuitee } from '@/libs/NuiteeConnect';
import type { FlightOffer } from '@/utils/NuiteeConnect';
import { TripSelectionValidation } from '@/validations/TripSelectionValidation';

/**
 * Holds a hotel offer to show its final price and terms, and reads the hotel's name and address.
 * @param nuitee - The client.
 * @param offerId - The hotel offer from the search.
 * @returns The hold, with the hotel's details when Nuitee has them.
 */
const holdHotel = async (nuitee: NuiteeClient, offerId: string): Promise<HeldHotel> => {
  const hold = await nuitee.prebookHotel(offerId);
  const details = await nuitee.getHotel(hold.hotelId).catch(() => null);

  return { ...hold, details };
};

/**
 * Lists a round trip's airports in order, such as BNA → LAS → BNA.
 * @param flight - The flight.
 * @returns The route.
 */
const route = (flight: FlightOffer) =>
  [flight.outbound.from, flight.outbound.to, ...(flight.inbound ? [flight.inbound.to] : [])].join(
    ' → ',
  );

/**
 * Builds the booking form's hidden fields: the offers, the prices the admin sees and agrees to, and a fresh
 * reference, so sending the form twice books once.
 * @param options - The mode, the travelers and what was held.
 * @returns The fields.
 */
const bookingFields = (options: {
  mode: 'sandbox' | 'live';
  adults: number;
  flight: FlightOffer | undefined;
  hotel: (HeldHotel & { offerId: string }) | undefined;
}): Record<string, string> => {
  const { flight, hotel } = options;

  return {
    reference: crypto.randomUUID(),
    mode: options.mode,
    adults: String(options.adults),
    ...(flight && {
      flightOfferId: flight.offerId,
      flightTotal: String(flight.total),
      flightCurrency: flight.currency,
      flightSummary: [flight.carrier, route(flight), flight.fareFamily].filter(Boolean).join(', '),
      flightStart: flight.outbound.departAt.slice(0, 10),
      ...(flight.inbound && { flightEnd: flight.inbound.arriveAt.slice(0, 10) }),
    }),
    ...(hotel && {
      hotelOfferId: hotel.offerId,
      hotelTotal: String(hotel.price),
      hotelCurrency: hotel.currency,
      ...(hotel.commission !== undefined && { hotelCommission: String(hotel.commission) }),
      hotelSummary: [hotel.details?.name ?? hotel.hotelId, hotel.roomName]
        .filter(Boolean)
        .join(', '),
      checkin: hotel.checkin,
      checkout: hotel.checkout,
    }),
  };
};

export default async function BookTripPage(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({ locale, namespace: 'BookTripPage' });
  const selection = TripSelectionValidation.safeParse(await props.searchParams);
  const nuitee = getNuitee();
  const backLink = (
    <Link href="/dashboard/suppliers/" className="text-indigo-600 hover:text-indigo-800">
      {t('back_link')}
    </Link>
  );

  if (!nuitee) {
    return (
      <div className="space-y-6 py-8">
        <NuiteeStatusPanel />
      </div>
    );
  }

  if (!selection.success || (!selection.data.flight && !selection.data.hotel)) {
    return (
      <div className="space-y-4 py-8">
        <p>{t('nothing_picked')}</p>
        {backLink}
      </div>
    );
  }

  const { adults } = selection.data;
  const [flight, hotel] = await Promise.allSettled([
    selection.data.flight ? nuitee.verifyFlight(selection.data.flight) : undefined,
    selection.data.hotel ? holdHotel(nuitee, selection.data.hotel) : undefined,
  ]);
  const failures = [
    ...(flight.status === 'rejected'
      ? [t('flight_failed', { message: String(flight.reason) })]
      : []),
    ...(hotel.status === 'rejected' ? [t('hotel_failed', { message: String(hotel.reason) })] : []),
  ];
  const heldFlight = flight.status === 'fulfilled' ? flight.value : undefined;
  const heldHotel = hotel.status === 'fulfilled' ? hotel.value : undefined;

  return (
    <div className="space-y-6 py-8">
      <NuiteeStatusPanel />
      {heldFlight && <HeldFlightCard flight={heldFlight} />}
      {heldHotel && <HeldHotelCard hotel={heldHotel} />}

      {failures.length > 0 ? (
        <section className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          {failures.map((failure) => (
            <p key={failure}>{failure}</p>
          ))}
          {backLink}
        </section>
      ) : (
        <TripBookingForm
          mode={nuitee.state}
          adults={adults}
          needsPassengerDetails={heldFlight !== undefined}
          currency={heldFlight?.currency ?? heldHotel?.currency ?? 'USD'}
          hidden={bookingFields({
            mode: nuitee.state,
            adults,
            flight: heldFlight,
            hotel:
              heldHotel && selection.data.hotel
                ? { ...heldHotel, offerId: selection.data.hotel }
                : undefined,
          })}
        />
      )}
    </div>
  );
}
