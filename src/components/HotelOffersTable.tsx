import { getFormatter, getTranslations } from 'next-intl/server';
import type { HotelOffer } from '@/utils/NuiteeConnect';
import { PayAtHotelFees } from './PayAtHotelFees';

export const HotelOffersTable = async (props: { offers: HotelOffer[] }) => {
  const t = await getTranslations('HotelOffersTable');
  const format = await getFormatter();

  // Cancellation deadlines come as "YYYY-MM-DD HH:mm:ss" in GMT.
  const deadline = (value: string) =>
    format.dateTime(new Date(`${value.replace(' ', 'T')}Z`), {
      timeZone: 'UTC',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  const money = (amount: number, currency: string) =>
    format.number(amount, { style: 'currency', currency });

  return (
    <table className="mt-2 w-full text-left text-sm">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 font-medium">{t('pick_column')}</th>
          <th className="py-1 font-medium">{t('hotel_column')}</th>
          <th className="py-1 font-medium">{t('room_column')}</th>
          <th className="py-1 font-medium">{t('cancellation_column')}</th>
          <th className="py-1 text-right font-medium">{t('total_column')}</th>
        </tr>
      </thead>
      <tbody>
        {props.offers.map((offer) => (
          <tr key={offer.offerId} className="border-t border-slate-100 align-top">
            <td className="py-2 pr-2">
              <input
                type="radio"
                name="hotel"
                value={offer.offerId}
                aria-label={t('pick_label', { hotel: offer.name })}
                className="size-4"
              />
            </td>
            <td className="py-2">
              <span className="block">{offer.name}</span>
              <span className="block text-xs text-slate-500">
                {offer.stars ? t('stars', { count: offer.stars }) : ''}
                {offer.rating
                  ? ` · ${t('rating', { rating: offer.rating, reviews: offer.reviewCount ?? 0 })}`
                  : ''}
              </span>
            </td>
            <td className="py-2">
              <span className="block">{offer.roomName ?? '—'}</span>
              <span className="block text-xs text-slate-500">{offer.board}</span>
            </td>
            <td className="py-2">
              {offer.refundable && offer.cancelBy
                ? t('free_until', { date: deadline(offer.cancelBy) })
                : t('non_refundable')}
            </td>
            <td className="py-2 text-right">
              <span className="block font-semibold">{money(offer.total, offer.currency)}</span>
              <span className="block text-xs text-slate-500">
                {t('commission', { amount: money(offer.commission, offer.currency) })}
              </span>
              <PayAtHotelFees
                fees={offer.payAtHotel}
                total={offer.total}
                currency={offer.currency}
                className="text-xs"
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
