import { getFormatter, getTranslations } from 'next-intl/server';
import type { FlightOffer } from '@/utils/NuiteeConnect';
import { FareTerms, FlightLegLine } from './FlightDetails';

export const FlightOffersTable = async (props: { offers: FlightOffer[] }) => {
  const t = await getTranslations('FlightOffersTable');
  const format = await getFormatter();

  return (
    <table className="mt-2 w-full text-left text-sm">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 font-medium">{t('pick_column')}</th>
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
            <td className="py-2 pr-2">
              <input
                type="radio"
                name="flight"
                value={offer.offerId}
                aria-label={t('pick_label', { carrier: offer.carrier })}
                className="size-4"
              />
            </td>
            <td className="py-2">{offer.carrier}</td>
            <td className="py-2">
              <FlightLegLine leg={offer.outbound} />
            </td>
            <td className="py-2">{offer.inbound ? <FlightLegLine leg={offer.inbound} /> : '—'}</td>
            <td className="py-2">
              <FareTerms offer={offer} />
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
