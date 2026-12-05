import { useLocale, useTranslations } from 'next-intl';
import type { FlightLeg, FlightOffer } from '@/utils/NuiteeConnect';
import { formatClock, formatDay, nightsBetween } from '@/utils/SiteFormat';

// One direction of a flight: the day, both airports with their local times, the stops and the flight numbers.
const LegRow = (props: { label: string; leg: FlightLeg }) => {
  const t = useTranslations('FlightSummary');
  const locale = useLocale();
  // Arriving the next day (or later), in local times.
  const daysLater = nightsBetween(props.leg.departAt.slice(0, 10), props.leg.arriveAt.slice(0, 10));

  return (
    <div className="grid grid-cols-[3.5rem_1fr] gap-x-3 border-t border-rule py-3 first:border-t-0">
      <span className="field-label pt-1 text-dim">{props.label}</span>
      <div className="font-data text-sm">
        <p>
          {formatDay(props.leg.departAt, locale)} · {props.leg.from}{' '}
          {formatClock(props.leg.departAt, locale)} → {props.leg.to}{' '}
          {formatClock(props.leg.arriveAt, locale)}
          {daysLater > 0 && (
            <sup className="ml-0.5 text-spin">{t('next_day', { days: daysLater })}</sup>
          )}
        </p>
        <p className="mt-1 text-dim">
          {props.leg.stops === 0 ? t('nonstop') : t('stops', { count: props.leg.stops })} ·{' '}
          {props.leg.flights.join(', ')}
        </p>
      </div>
    </div>
  );
};

// A round-trip flight: the airline, then the way out and the way back.
export const FlightSummary = (props: { flight: FlightOffer }) => {
  const t = useTranslations('FlightSummary');

  return (
    <div>
      <p className="font-display text-xl font-semibold uppercase">{props.flight.carrier}</p>
      <LegRow label={t('out')} leg={props.flight.outbound} />
      {props.flight.inbound && <LegRow label={t('back')} leg={props.flight.inbound} />}
    </div>
  );
};
