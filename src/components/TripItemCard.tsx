import { getFormatter, getTranslations } from 'next-intl/server';
import { cancelTripBookingItem } from '@/actions/TripBookingActions';
import type { NuiteeClient } from '@/libs/NuiteeConnect';
import type { TripItem } from '@/libs/TripBooking';
import { fromCents, toCents } from '@/utils/TripBooking';

const STATUS_COLOR: Record<TripItem['status'], string> = {
  booking: 'text-amber-600',
  booked: 'text-emerald-600',
  failed: 'text-red-600',
  unknown: 'text-red-600',
  not_booked: 'text-slate-500',
  cancel_pending: 'text-amber-600',
  cancelled: 'text-slate-500',
};

/**
 * Reads an item's status at Nuitee now, and for a booked flight what cancelling would refund.
 * @param nuitee - The client, already checked to be on the trip's mode.
 * @param item - The item.
 * @returns The live status and the quote; either is undefined when Nuitee doesn't answer.
 */
const readLive = async (nuitee: NuiteeClient, item: TripItem & { bookingId: string }) => {
  const [booking, quote] = await Promise.allSettled([
    item.kind === 'flight'
      ? nuitee.getFlightBooking(item.bookingId)
      : nuitee.getHotelBooking(item.bookingId),
    item.kind === 'flight' && item.status === 'booked'
      ? nuitee.quoteFlightCancellation(item.bookingId)
      : undefined,
  ]);

  return {
    status: booking.status === 'fulfilled' ? booking.value.status : undefined,
    quote: quote.status === 'fulfilled' ? quote.value?.at(0) : undefined,
  };
};

export const TripItemCard = async (props: {
  item: TripItem;
  nuitee: NuiteeClient | null;
  mode: 'sandbox' | 'live';
}) => {
  const t = await getTranslations('TripItemCard');
  const format = await getFormatter();
  const { item } = props;
  const money = (cents: number) =>
    format.number(fromCents(cents), { style: 'currency', currency: item.currency });
  const { bookingId } = item;
  const live =
    bookingId && props.nuitee?.state === props.mode
      ? await readLive(props.nuitee, { ...item, bookingId })
      : undefined;

  return (
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm">
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        {t(`kind_${item.kind}`)}
      </p>
      <h3 className="text-lg font-bold text-slate-900">{item.summary}</h3>
      <p>
        {item.endDate ? t('dates', { start: item.startDate, end: item.endDate }) : item.startDate}
      </p>
      <p className={`font-semibold ${STATUS_COLOR[item.status]}`}>
        {t(`status_${item.status}`)}
        {live?.status && (
          <span className="font-normal text-slate-500">
            {' '}
            · {t('live_status', { status: live.status })}
          </span>
        )}
      </p>
      <p className="text-slate-500">{t(`status_${item.status}_note`)}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-slate-500">{t('total')}</dt>
        <dd className="font-semibold">{money(item.totalCents)}</dd>
        {item.commissionCents !== null && (
          <>
            <dt className="text-slate-500">{t('commission')}</dt>
            <dd>{money(item.commissionCents)}</dd>
          </>
        )}
        {item.bookingId && (
          <>
            <dt className="text-slate-500">{t('booking_id')}</dt>
            <dd className="font-mono">{item.bookingId}</dd>
          </>
        )}
        {item.confirmation && (
          <>
            <dt className="text-slate-500">{t('confirmation')}</dt>
            <dd className="font-mono">{item.confirmation}</dd>
          </>
        )}
        {item.refundCents !== null && (
          <>
            <dt className="text-slate-500">{t('refund')}</dt>
            <dd>{money(item.refundCents)}</dd>
          </>
        )}
      </dl>
      {item.error && <p className="rounded-md bg-red-50 p-3 text-red-700">{item.error}</p>}

      {item.status === 'booked' && (
        <form
          action={cancelTripBookingItem}
          className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4"
        >
          <input type="hidden" name="itemId" value={item.id} />
          {live?.quote && (
            <p className="w-full text-slate-600">
              {t('cancel_quote', {
                refund: live.quote.refund === undefined ? '—' : money(toCents(live.quote.refund)),
                penalty: money(toCents(live.quote.penalty ?? 0)),
              })}
            </p>
          )}
          <label className="flex items-center gap-2 text-slate-700">
            <input type="checkbox" name="confirm" required className="size-4" />
            {t(`cancel_confirm_${props.mode}`)}
          </label>
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700"
          >
            {t('cancel_button')}
          </button>
        </form>
      )}
    </section>
  );
};
