'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { FlapBoard } from '@/components/board/FlapBoard';
import { HOUSING, Scrawl } from '@/components/board/Scrawl';
import { BUDGET_SCENES, DIAL, remarkBand, sceneIndex, snapBudget } from '@/utils/BudgetScenes';
import { formatMoney } from '@/utils/SiteFormat';

// From SpinTrip v1's `src/landing/BudgetToy.tsx`: drag the number and the photo behind it follows the money.

const PRESETS = [
  { amount: 400, id: 'p400' },
  { amount: 650, id: 'p650' },
  { amount: 1500, id: 'p1500' },
  { amount: 2800, id: 'p2800' },
  { amount: 4800, id: 'p4800' },
] as const;

const START_BUDGET = 1500;

const REMARKS = [
  'r0',
  'r1',
  'r2',
  'r3',
  'r4',
  'r5',
  'r6',
  'r7',
  'r8',
  'r9',
  'r10',
  'r11',
  'r12',
  'r13',
  'r14',
  'r15',
] as const;

/**
 * The photo behind the dial: out of focus, turned down where the words sit. A new photo fades in over the last.
 * @param props - The backdrop.
 * @param props.index - Which scene shows.
 * @returns The backdrop.
 */
const SceneBackdrop = (props: { index: number }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {BUDGET_SCENES.map((scene, i) => (
      // Every photo is small and the dial can jump anywhere, so all of them load once the section is near.
      <Image
        key={scene.id}
        src={scene.src}
        alt=""
        fill
        sizes="100vw"
        style={{ objectPosition: scene.focus }}
        className={`scale-110 object-cover blur-[7px] saturate-[1.2] transition-opacity duration-700 ease-out ${i === props.index ? 'opacity-100' : 'opacity-0'}`}
      />
    ))}
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_48%_75%_at_24%_55%,rgb(14_13_11/0.84)_0%,rgb(14_13_11/0.76)_55%,rgb(14_13_11/0.3)_100%),linear-gradient(90deg,rgb(14_13_11/0.3),rgb(14_13_11/0.12))]" />
    <div className="absolute inset-x-0 top-0 h-36 bg-[linear-gradient(rgb(14_13_11/0.6),transparent)]" />
    <div className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(transparent,rgb(14_13_11/0.6))]" />
  </div>
);

/**
 * The budget dial: a number on the board, a fader, presets, and the scene that money buys behind it.
 * @returns The section.
 */
export const BudgetDial = () => {
  const t = useTranslations('HomeBudget');
  const locale = useLocale();
  const still = useReducedMotion() ?? false;
  const [budget, setBudget] = useState<number>(START_BUDGET);
  const [since, setSince] = useState(0);
  const money = (dollars: number) => formatMoney(dollars * 100, { currency: 'USD', locale });
  const scene = sceneIndex(budget);
  const current = BUDGET_SCENES[scene] ?? BUDGET_SCENES[0];
  const remark = t(`remarks.${REMARKS[remarkBand(budget)] ?? 'r0'}`);
  const fill = ((budget - DIAL.min) / (DIAL.max - DIAL.min)) * 100;

  // `at` is the event's time stamp, on the same clock as the board's animation frames.
  const setAmount = (dollars: number, at: number) => {
    const next = snapBudget(dollars);

    if (next !== budget) {
      setBudget(next);
      setSince(at);
    }
  };

  return (
    <section className="bleed relative flex min-h-[92vh] items-center overflow-hidden border-t border-rule bg-board py-20">
      <SceneBackdrop index={scene} />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.95fr)] lg:gap-12">
        <div>
          <p className="field-label text-spin">{t('kicker')}</p>
          <h2 className="display mt-3 text-[clamp(48px,6.4vw,96px)] leading-[0.9] font-bold">
            {t('title')}
          </h2>
          <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-paper/85">{t('body')}</p>
          <div className="mt-7 flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const active = budget === preset.amount;

              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={(event) => {
                    setAmount(preset.amount, event.timeStamp);
                  }}
                  className={`min-h-11 rounded-[4px] border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-spin bg-spin text-board'
                      : 'border-paper/20 bg-board/75 text-paper hover:border-spin/60 hover:bg-panel/90'
                  }`}
                >
                  <span className="amount block text-xl leading-none">{money(preset.amount)}</span>
                  <span
                    className={`data mt-1 block text-[11px] tracking-[0.08em] uppercase ${active ? 'text-board/80' : 'text-dim'}`}
                  >
                    {t(`presets.${preset.id}`)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <motion.div
          initial={still ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.55 }}
          className={`bg-board/88 p-6 backdrop-blur-xs sm:p-8 ${HOUSING}`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
            <span className="field-label">{t('ceiling_label')}</span>
            <span className="data rounded-[3px] bg-flap px-2 py-1 text-xs font-bold tracking-[0.08em] text-spin uppercase">
              {t(`scenes.${current?.id ?? 'bus'}`)}
            </span>
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="[container-type:inline-size] w-full max-w-[340px]">
              <FlapBoard
                rows={[money(budget).padStart(6, ' ')]}
                mode={still || since === 0 ? 'static' : 'settle'}
                since={since}
                label={t('board_label', { amount: money(budget) })}
                maxTile="3.4rem"
                inset="0px"
              />
            </div>
            <div className="min-h-[42px] sm:text-right">
              <Scrawl key={remark} tilt={-5} writeAfter={0} className="text-[28px] sm:text-[34px]">
                {remark}
              </Scrawl>
            </div>
          </div>

          <div className="mt-8">
            <label htmlFor="home-budget" className="sr-only">
              {t('slider_label')}
            </label>
            <input
              id="home-budget"
              type="range"
              min={DIAL.min}
              max={DIAL.max}
              step={DIAL.step}
              value={budget}
              onChange={(event) => {
                setAmount(Number(event.target.value), event.timeStamp);
              }}
              className="range cursor-ew-resize"
              style={{ '--fill': `${fill}%`, '--range-track': 'rgb(243 239 228 / 0.22)' }}
            />
            <div className="data mt-1 flex justify-between text-xs tracking-[0.08em] text-dim uppercase">
              <span>{money(DIAL.min)}</span>
              <span>{money(DIAL.max)}</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] border border-rule bg-rule">
            <div className="bg-panel p-3">
              <span className="field-label block">{t('stat_ceiling')}</span>
              <span className="amount mt-1 block text-[22px] text-paper">{money(budget)}</span>
            </div>
            <div className="bg-panel p-3">
              <span className="field-label block">{t('stat_leftover')}</span>
              <span className="amount mt-1 block text-[22px] text-spin">
                {t('stat_leftover_value')}
              </span>
            </div>
            <div className="bg-panel p-3">
              <span className="field-label block">{t('stat_control')}</span>
              <span className="amount mt-1 block text-[22px] text-dim">
                {t('stat_control_value')}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      <p className="absolute right-6 bottom-4 z-10 text-xs text-paper/55">
        {t('photo_credit', { credit: current?.credit ?? '' })}
      </p>
    </section>
  );
};
