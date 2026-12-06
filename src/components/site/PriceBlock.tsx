import { useLocale, useTranslations } from 'next-intl';
import type { AllInPrice } from '@/utils/Pricing';
import { formatMoney } from '@/utils/SiteFormat';

// Shows a package's all-in price above everything else, then how it splits: the flight, the hotel paid now and what
// is paid at the hotel, and the price per person for two.
export const PriceBlock = (props: { price: AllInPrice; size?: 'large' | 'small' }) => {
  const t = useTranslations('PriceBlock');
  const locale = useLocale();
  const money = (cents: number) => formatMoney(cents, { currency: props.price.currency, locale });

  return (
    <div>
      <p
        className={`font-data font-bold text-paper ${props.size === 'small' ? 'text-3xl' : 'text-5xl'}`}
      >
        {money(props.price.totalCents)}
      </p>
      <p className="field-label mt-1 text-dim">{t('all_in')}</p>
      <p className="mt-2 font-data text-sm text-dim">
        {t('split_flight', { amount: money(props.price.flightCents) })}
        {' · '}
        {t('split_hotel', { amount: money(props.price.hotelNowCents) })}
        {props.price.atHotelCents > 0 && (
          <>
            {' · '}
            {t('split_at_hotel', { amount: money(props.price.atHotelCents) })}
          </>
        )}
      </p>
      {props.price.perPersonCents !== undefined && (
        <p className="mt-1 font-data text-sm text-dim">
          {t('per_person', { amount: money(props.price.perPersonCents) })}
        </p>
      )}
      {props.price.hasUnpricedFee && <p className="mt-1 text-sm text-dim">{t('unpriced_fee')}</p>}
    </div>
  );
};
