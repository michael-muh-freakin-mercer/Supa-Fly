import { getFormatter, getTranslations } from 'next-intl/server';
import type { FlightLeg, FlightOffer } from '@/utils/NuiteeConnect';

export const FlightOffersTable = async (props: { offers: FlightOffer[] }) => {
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
  const leg = (value: FlightLeg) => (
    <>
      <span className="block">
        {value.from} {time(value.departAt)} → {value.to} {time(value.arriveAt)}
      </span>
      <span className="block text-xs text-slate-500">
        {t('stops', { count: value.stops })} · {value.flights.join(', ')}
      </span>
    </>
  );

  return (
    <table className="mt-2 w-full text-left text-sm">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 font-medium">{t('airline_column')}</th>
          <th className="py-1 font-medium">{t('outbound_column')}</th>
          <th className="py-1 font-medium">{t('return_column')}</th>
          <th className="py-1 font-medium">{t('fare_column')}</th>
          <th className="py-1 text-right font-medium">{t('total_column')}</th>
        </tr>
      </thead>
      <tbody>
        {props.offers.map((offer) => (
          <tr key={offer.offerId} className="border-t border-slate-100 align-top">
            <td className="py-2">{offer.carrier}</td>
            <td className="py-2">{leg(offer.outbound)}</td>
            <td className="py-2">{offer.inbound ? leg(offer.inbound) : '—'}</td>
            <td className="py-2">
              <span className="block">{offer.fareFamily ?? '—'}</span>
              <span className="block text-xs text-slate-500">
                {t(`refund_${offer.refund}`)}
                {offer.voucherOnly ? ` ${t('voucher_only')}` : ''} · {t(`change_${offer.change}`)}
                {offer.hasCheckedBag ? ` · ${t('checked_bag')}` : ''}
              </span>
              {offer.feeNotes.map((note) => (
                <span key={note} className="block text-xs text-amber-700">
                  {note}
                </span>
              ))}
            </td>
            <td className="py-2 text-right font-semibold">
              {format.number(offer.total, { style: 'currency', currency: offer.currency })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
