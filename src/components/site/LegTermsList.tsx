import { useLocale, useTranslations } from 'next-intl';
import { flightTerms, hotelTerms } from '@/utils/LegTerms';
import type { FlightOffer } from '@/utils/NuiteeConnect';
import { formatDeadline } from '@/utils/SiteFormat';

// Each leg's cancellation terms in plain words: the hotel's in its own time zone, and the flight's refund and change
// rules.
export const LegTermsList = (props: {
  hotel: { refundable: boolean; cancelTimes: string[] };
  flight: Pick<FlightOffer, 'refund' | 'change' | 'voucherOnly'>;
  timeZone: string;
}) => {
  const t = useTranslations('LegTermsList');
  const locale = useLocale();
  const hotel = hotelTerms(props.hotel);
  const flight = flightTerms(props.flight);

  return (
    <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-2 text-sm">
      <dt className="field-label pt-0.5 text-dim">{t('hotel')}</dt>
      <dd>
        {hotel.kind === 'free_cancel'
          ? t('hotel_free_cancel', {
              deadline: formatDeadline(hotel.deadline, { timeZone: props.timeZone, locale }),
            })
          : t(`hotel_${hotel.kind}`)}
      </dd>
      <dt className="field-label pt-0.5 text-dim">{t('flight')}</dt>
      <dd>
        {t(`refund_${flight.refund}`)} {t(`change_${flight.change}`)}
      </dd>
    </dl>
  );
};
