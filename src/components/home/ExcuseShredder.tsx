'use client';

import type { MotionValue } from 'motion/react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Scrawl, Underline } from '@/components/board/Scrawl';

// From SpinTrip v1's `src/landing/ExcuseShredder.tsx`: four excuses on boarding passes, each struck through in marker
// and torn off as the page scrolls, until the three limits are all that's left.

const EXCUSES = [
  { id: 'tabs', code: 'TAB 47' },
  { id: 'saved', code: 'SAV 412' },
  { id: 'chat', code: 'GRP 23' },
  { id: 'plant', code: 'PLT 01' },
] as const;

const LIMITS = ['budget', 'days', 'airport'] as const;

type Excuse = (typeof EXCUSES)[number];

/**
 * One excuse on a boarding pass. Each owns a slice of the scroll: it comes in, gets struck through, then tears away.
 * @param props - The pass.
 * @param props.item - The excuse.
 * @param props.index - Its place in the pile.
 * @param props.progress - How far the page has scrolled through the section, 0 to 1.
 * @returns The pass.
 */
const ExcuseSlip = (props: { item: Excuse; index: number; progress: MotionValue<number> }) => {
  const t = useTranslations('HomeShredder');
  const { index, progress } = props;
  const start = index * 0.19;
  const slashStart = start + 0.05;
  const tearStart = start + 0.13;
  const end = start + 0.22;

  const opacity = useTransform(
    progress,
    [Math.max(0, start - 0.04), start + 0.02, tearStart + 0.06, end],
    [index === 0 ? 1 : 0, 1, 1, 0],
  );
  const y = useTransform(
    progress,
    [start, start + 0.04, tearStart, end],
    [index === 0 ? 0 : 48, 0, 0, -34],
  );
  const slash = useTransform(progress, [slashStart, tearStart], [0, 1]);
  // Hidden until the pen moves: at length 0 the round cap still leaves a dot.
  const slashOpacity = useTransform(progress, [slashStart, slashStart + 0.002], [0, 1]);
  const stubY = useTransform(progress, [tearStart, end], [0, 90]);
  const stubRotate = useTransform(progress, [tearStart, end], [0, index % 2 === 0 ? 8 : -8]);
  const stubOpacity = useTransform(progress, [tearStart, end], [1, 0]);

  return (
    <motion.div
      style={{ opacity, y, zIndex: 20 - index }}
      className="card-stock absolute inset-x-0 top-1/2 -translate-y-1/2"
    >
      <div className="panel relative rounded-b-none border-b-0 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <span className="data rounded-[3px] bg-flap px-2 py-1 text-xs font-bold tracking-[0.12em] text-spin uppercase">
            {props.item.code} · {t(`excuses.${props.item.id}.label`)}
          </span>
          <span className="data text-xs tracking-[0.1em] text-dim uppercase">
            {t(`excuses.${props.item.id}.seat`)}
          </span>
        </div>
        <div className="relative mt-4">
          <p className="display text-[clamp(28px,4vw,44px)] leading-[1.02] text-paper">
            {t(`excuses.${props.item.id}.excuse`)}
          </p>
          <svg
            viewBox="0 0 400 80"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -inset-x-2 inset-y-0 h-full w-[calc(100%+16px)] overflow-visible"
            aria-hidden="true"
          >
            <motion.path
              d="M6 52 C 110 30, 270 46, 394 18"
              fill="none"
              stroke="var(--color-marker)"
              strokeWidth="6"
              strokeLinecap="round"
              style={{ pathLength: slash, opacity: slashOpacity }}
            />
          </svg>
        </div>
      </div>

      <motion.div
        style={{ y: stubY, rotate: stubRotate, opacity: stubOpacity }}
        className="origin-top"
      >
        <div className="panel rounded-t-none border-t-0 px-6 pb-6 sm:px-8 sm:pb-7">
          <div className="perf -mx-6 mb-4 sm:-mx-8" />
          <div className="flex items-center justify-between gap-4">
            <Scrawl tilt={-3} className="text-[26px] sm:text-[32px]">
              {t(`excuses.${props.item.id}.scrawl`)}
            </Scrawl>
            <span className="data text-xs font-bold tracking-[0.12em] text-signal uppercase">
              {t('torn')}
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/**
 * The same excuse, already struck through, for a reader who asked for less motion.
 * @param props - The pass.
 * @param props.item - The excuse.
 * @returns The pass.
 */
const StillSlip = (props: { item: Excuse }) => {
  const t = useTranslations('HomeShredder');

  return (
    <div className="card-stock">
      <div className="panel relative overflow-hidden p-5">
        <div className="flex items-center justify-between">
          <span className="data text-xs font-bold tracking-[0.1em] text-spin uppercase">
            {props.item.code}
          </span>
          <span className="data text-xs tracking-[0.1em] text-dim uppercase">
            {t(`excuses.${props.item.id}.seat`)}
          </span>
        </div>
        <p className="display mt-2 text-[28px] leading-tight text-paper line-through decoration-marker decoration-2">
          {t(`excuses.${props.item.id}.excuse`)}
        </p>
        <div className="perf -mx-5 my-3" />
        <Scrawl tilt={-3} className="text-2xl">
          {t(`excuses.${props.item.id}.scrawl`)}
        </Scrawl>
      </div>
    </div>
  );
};

/**
 * What's left once the excuses are gone: the three limits a trip is built inside.
 * @returns The limits.
 */
const LimitsCard = () => {
  const t = useTranslations('HomeShredder');

  return (
    <div className="panel border-spin/35 bg-panel/95 p-6 shadow-[0_32px_90px_-20px_rgb(0_0_0/0.9)] sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="display text-[clamp(30px,3.6vw,44px)] font-bold">
          {t('limits_title')}{' '}
          <span className="relative inline-block text-spin">
            {t('limits_punch')}
            <Underline />
          </span>
        </h3>
        <Scrawl tilt={-4} className="text-2xl">
          {t('limits_scrawl')}
        </Scrawl>
      </div>
      <ul className="mt-5 divide-y divide-rule border-t border-rule">
        {LIMITS.map((id, i) => (
          <li key={id} className="flex items-center gap-3.5 py-3">
            <span className="data grid size-9 shrink-0 place-items-center rounded-[4px] bg-flap text-sm font-bold text-spin">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0 flex-1">
              <span className="display text-xl tracking-[0.04em] text-paper">
                {t(`limits.${id}.title`)}
              </span>
              <p className="text-sm text-dim">{t(`limits.${id}.note`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

/**
 * The excuse shredder: a tall section whose stage sticks while the excuses tear away.
 * @returns The section.
 */
export const ExcuseShredder = () => {
  const t = useTranslations('HomeShredder');
  const still = useReducedMotion() ?? false;
  const container = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: container, offset: ['start start', 'end end'] });
  const limitsOpacity = useTransform(scrollYProgress, [0.74, 0.88], [0, 1]);
  const limitsY = useTransform(scrollYProgress, [0.74, 0.9], [40, 0]);
  const barWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);

  const heading = (
    <>
      <p className="field-label text-spin">{t('kicker')}</p>
      <h2 className="display mt-3 text-[clamp(48px,6.2vw,92px)] leading-[0.9] font-bold">
        <span className="block">{t('title_1')}</span>{' '}
        <span className="block text-dim">{t('title_2')}</span>
      </h2>
    </>
  );

  if (still) {
    return (
      <section className="bleed border-t border-rule bg-board px-4 py-20">
        <div className="mx-auto max-w-6xl">
          {heading}
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {EXCUSES.map((item) => (
              <StillSlip key={item.id} item={item} />
            ))}
          </div>
          <div className="mt-12">
            <LimitsCard />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={container} className="bleed relative h-[340vh] border-t border-rule bg-board">
      <div className="sticky top-0 flex h-dvh flex-col justify-center overflow-hidden px-4">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            {heading}
            <div className="mt-8 h-1 w-full max-w-[260px] overflow-hidden rounded-full bg-rule">
              <motion.div className="h-full bg-spin" style={{ width: barWidth }} />
            </div>
          </div>
          <div className="relative min-h-[340px] sm:min-h-[390px]">
            {EXCUSES.map((item, index) => (
              <ExcuseSlip key={item.id} item={item} index={index} progress={scrollYProgress} />
            ))}
            <motion.div style={{ opacity: limitsOpacity, y: limitsY }} className="relative z-30">
              <LimitsCard />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
