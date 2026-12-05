import { useTranslations } from 'next-intl';
import { findDestination } from '@/data/Destinations';
import type { BuildProgress } from '@/utils/SitePackage';
import type { BoardRow } from './DepartureBoard';
import { DepartureBoard } from './DepartureBoard';

// The loading lines take turns every 2 seconds, as the page polls.
const LINE_KEYS = [
  'line_answers',
  'line_catalog',
  'line_airlines',
  'line_hotels',
  'line_math',
  'line_drop',
] as const;

// The waiting board while a build runs: each place priced or being priced, by airport code, then a loading line
// that flips each time the page polls. Never a bare spinner.
export const BuildBoard = (props: { progress: BuildProgress; elapsedSeconds: number }) => {
  const t = useTranslations('BuildBoard');
  const lineKey =
    LINE_KEYS[Math.floor(props.elapsedSeconds / 2) % LINE_KEYS.length] ?? 'line_answers';
  const placeRow = (id: string, done: boolean): BoardRow => {
    const place = findDestination(id);

    return {
      key: id,
      label: place?.airport ?? '',
      value: place?.city ?? id,
      status: done ? t('status_priced') : t('status_pricing'),
      done,
    };
  };

  return (
    <DepartureBoard
      caption={t('caption')}
      rows={[
        ...props.progress.priced.map((id) => placeRow(id, true)),
        ...props.progress.pricing.map((id) => placeRow(id, false)),
        { key: lineKey, label: t('label_now'), value: t(lineKey), status: '', done: false },
      ]}
    />
  );
};
