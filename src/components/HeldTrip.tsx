import { getFormatter, getTranslations } from 'next-intl/server';
import type { NuiteeClient } from '@/libs/NuiteeConnect';
import type { FlightOffer } from '@/utils/NuiteeConnect';
import { FareTerms, FlightLegLine } from './FlightDetails';
import { PayAtHotelFees } from './PayAtHotelFees';

export type HeldHotel = Awaited<ReturnType<NuiteeClient['prebookHotel']>> & {
  details: Awaited<ReturnType<NuiteeClient['getHotel']>> | null;
};

const Card = (props: { title: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-6">
    <h3 className="text-xl font-bold text-slate-900">{props.title}</h3>
    <div className="mt-4 space-y-3 text-sm">{props.children}</div>
  </section>
);

export const HeldFlightCard = async (props: { flight: FlightOffer }) => {
  const t = await getTranslations('HeldTrip');
  const format = await getFormatter();

  return (
    <Card title={t('flight_title', { carrier: props.flight.carrier })}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="font-medium text-slate-500">{t('outbound')}</p>
          <FlightLegLine leg={props.flight.outbound} />
        </div>
        {props.flight.inbound && (
          <div>
            <p className="font-medium text-slate-500">{t('return')}</p>
            <FlightLegLine leg={props.flight.inbound} />
          </div>
        )}
      </div>
      <div>
        <FareTerms offer={props.flight} />
      </div>
      <p className="text-lg font-semibold">
        {format.number(props.flight.total, { style: 'currency', currency: props.flight.currency })}
      </p>
      {props.flight.expiresAt && (
        <p className="text-slate-500">
          {t('flight_expires', {
            time: format.dateTime(new Date(props.flight.expiresAt), { timeStyle: 'short' }),
          })}
        </p>
      )}
    </Card>
  );
};

export const HeldHotelCard = async (props: { hotel: HeldHotel }) => {
  const t = await getTranslations('HeldTrip');
  const format = await getFormatter();
  const money = (amount: number) =>
    format.number(amount, { style: 'currency', currency: props.hotel.currency });
  const day = (value: string) =>
    format.dateTime(new Date(`${value}T00:00:00Z`), { timeZone: 'UTC', dateStyle: 'medium' });

  return (
    <Card title={props.hotel.details?.name ?? props.hotel.hotelId}>
      {props.hotel.details?.address && (
        <p className="text-slate-500">{props.hotel.details.address}</p>
      )}
      <p>
        {props.hotel.roomName ?? '—'} · {props.hotel.board}
      </p>
      <p>
        {t('stay', { checkin: day(props.hotel.checkin), checkout: day(props.hotel.checkout) })}
        {props.hotel.details?.checkinFrom &&
          ` · ${t('checkin_times', { from: props.hotel.details.checkinFrom, until: props.hotel.details.checkoutBy ?? '—' })}`}
      </p>
      <p className={props.hotel.refundable ? undefined : 'font-semibold text-red-700'}>
        {props.hotel.refundable && props.hotel.cancelBy
          ? t('free_until', {
              date: format.dateTime(new Date(`${props.hotel.cancelBy.replace(' ', 'T')}Z`), {
                timeZone: 'UTC',
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
            })
          : t('non_refundable')}
      </p>
      <p className="text-lg font-semibold">{money(props.hotel.price)}</p>
      <PayAtHotelFees
        fees={props.hotel.payAtHotel}
        total={props.hotel.price}
        currency={props.hotel.currency}
      />
      {props.hotel.commission !== undefined && (
        <p className="text-slate-500">
          {t('commission', { amount: money(props.hotel.commission) })}
        </p>
      )}
      {(props.hotel.priceChangePercent !== 0 || props.hotel.termsChanged) && (
        <p className="text-amber-700">
          {t('hotel_changed', {
            percent: format.number(props.hotel.priceChangePercent / 100, {
              style: 'percent',
              maximumFractionDigits: 1,
            }),
          })}
        </p>
      )}
    </Card>
  );
};
