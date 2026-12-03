import { getFormatter, getTranslations } from 'next-intl/server';
import type { FlightLeg, FlightOffer } from '@/utils/NuiteeConnect';

export const FlightLegLine = async (props: { leg: FlightLeg }) => {
  const t = await getTranslations('FlightOffersTable');
  const format = await getFormatter();

  // Nuitee sends times local to each airport, without a zone. Reading them as UTC and formatting in UTC keeps
  // the wall-clock time the traveler will see.
  const time = (value: string) =>
    format.dateTime(new Date(`${value}Z`), {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

  return (
    <>
      <span className="block">
        {props.leg.from} {time(props.leg.departAt)} → {props.leg.to} {time(props.leg.arriveAt)}
      </span>
      <span className="block text-xs text-slate-500">
        {t('stops', { count: props.leg.stops })} · {props.leg.flights.join(', ')}
      </span>
    </>
  );
};

export const FareTerms = async (props: { offer: FlightOffer }) => {
  const t = await getTranslations('FlightOffersTable');

  return (
    <>
      <span className="block">{props.offer.fareFamily ?? '—'}</span>
      <span className="block text-xs text-slate-500">
        {t(`refund_${props.offer.refund}`)}
        {props.offer.voucherOnly ? ` ${t('voucher_only')}` : ''} ·{' '}
        {t(`change_${props.offer.change}`)}
        {props.offer.hasCheckedBag ? ` · ${t('checked_bag')}` : ''}
      </span>
      {props.offer.feeNotes.map((note) => (
        <span key={note} className="block text-xs text-amber-700">
          {note}
        </span>
      ))}
    </>
  );
};
