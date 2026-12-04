import { getFormatter, getTranslations } from 'next-intl/server';
import type { PayAtHotelFee } from '@/utils/NuiteeConnect';

// Lists the fees the guest pays at the hotel, then what the stay costs them in all, when every amount is known and
// in the booking's currency.
export const PayAtHotelFees = async (props: {
  fees: PayAtHotelFee[];
  total: number;
  currency: string;
  className?: string;
}) => {
  const t = await getTranslations('PayAtHotelFees');
  const format = await getFormatter();

  if (props.fees.length === 0) {
    return null;
  }

  const money = (amount: number, currency: string) =>
    format.number(amount, { style: 'currency', currency });
  const isSummable = props.fees.every(
    (fee) => fee.amount !== undefined && (fee.currency ?? props.currency) === props.currency,
  );
  const guestTotal = props.fees.reduce((sum, fee) => sum + (fee.amount ?? 0), props.total);

  return (
    <span className={`block text-amber-700 ${props.className ?? ''}`}>
      {props.fees.map((fee, index) => (
        // Nuitee may list the same fee twice, so the index keeps keys unique.
        <span key={index} className="block">
          {fee.amount === undefined
            ? t('fee_unpriced', { description: fee.description ?? t('fee_default') })
            : t('fee', {
                amount: money(fee.amount, fee.currency ?? props.currency),
                description: fee.description ?? t('fee_default'),
              })}
        </span>
      ))}
      {isSummable && (
        <span className="block font-semibold">
          {t('guest_total', { amount: money(guestTotal, props.currency) })}
        </span>
      )}
    </span>
  );
};
