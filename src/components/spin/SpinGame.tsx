'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Link } from '@/libs/I18nNavigation';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';
import { SPIN_TIMING } from '@/utils/SpinMotion';
import type { SPIN_TAILS } from '@/utils/SpinPick';
import { pickSpin } from '@/utils/SpinPick';
import type { GlobeSpin } from './GlobeCanvas';
import { HoldToSpin } from './HoldToSpin';

// three.js loads after the page, in the browser only.
const Globe = dynamic(
  async () => {
    const globe = await import('./GlobeCanvas');

    return globe.GlobeCanvas;
  },
  { ssr: false },
);

/**
 * A catalog place the spin can land on.
 */
export type SpinPlace = { id: string; city: string; lat: number; lon: number };

type SpinState = Omit<GlobeSpin, 'target'> & {
  place: SpinPlace | undefined;
  tail: (typeof SPIN_TAILS)[number] | undefined;
};

// The spin: the globe, the sticker held for 1.5 s or a plain Spin button, then the place and "Make it mine". Catalog
// only: nothing is priced. With reduced motion it skips the spin and lands at once. It never explains the pick.
export const SpinGame = (props: { places: SpinPlace[]; compact?: boolean; idPrefix: string }) => {
  const t = useTranslations('SpinGame');
  const [spin, setSpin] = useState<SpinState>({
    phase: 'idle',
    startedAt: 0,
    reduced: false,
    place: undefined,
    tail: undefined,
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const busy = spin.phase === 'spinning' || spin.phase === 'revealing';

  const start = () => {
    const picked = pickSpin({
      places: props.places,
      previous: spin.place?.id,
      random: Math.random,
    });

    if (busy || !picked) {
      return;
    }

    for (const timer of timers.current) {
      clearTimeout(timer);
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const at = (phase: GlobeSpin['phase']) => ({
      ...picked,
      phase,
      startedAt: performance.now(),
      reduced,
    });

    if (reduced) {
      setSpin(at('revealed'));

      return;
    }

    setSpin(at('spinning'));
    timers.current = [
      setTimeout(() => {
        setSpin(at('revealing'));
      }, SPIN_TIMING.spinMs),
      setTimeout(() => {
        setSpin(at('revealed'));
      }, SPIN_TIMING.spinMs + SPIN_TIMING.revealMs),
    ];
  };

  const landed = spin.phase === 'revealed' ? spin.place : undefined;

  return (
    <div className="space-y-4">
      <div
        aria-hidden="true"
        className={`relative overflow-hidden rounded-md bg-board ${props.compact ? 'h-72 sm:h-96' : 'h-96 sm:h-[32rem]'}`}
      >
        <Globe
          spin={{ ...spin, target: spin.place && { lat: spin.place.lat, lon: spin.place.lon } }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-6">
        <HoldToSpin onComplete={start} disabled={busy} statusId={`${props.idPrefix}-hold-status`} />
        <button type="button" onClick={start} aria-disabled={busy} className={BUTTON_CLASS}>
          {t('spin_plain')}
        </button>
      </div>
      <div aria-live="polite" className="min-h-28 text-center">
        {busy && <p className="field-label text-dim">{t('spinning')}</p>}
        {landed && spin.tail && (
          <div className="space-y-4">
            <p className="font-display text-5xl leading-none font-bold uppercase sm:text-6xl">
              {t('result', { city: landed.city, tail: t(`tail_${spin.tail}`) })}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href={`/trip/new?place=${landed.id}`} className={BUTTON_CLASS}>
                {t('make_it_mine')}
              </Link>
              <button type="button" onClick={start} className={QUIET_BUTTON_CLASS}>
                {t('again')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
