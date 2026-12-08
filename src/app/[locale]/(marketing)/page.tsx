import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { InkDivider } from '@/components/board/InkDivider';
import { BudgetDial } from '@/components/home/BudgetDial';
import { DepartureHero } from '@/components/home/DepartureHero';
import { PickCard } from '@/components/site/PickCard';
import { DESTINATIONS } from '@/data/Destinations';
import { getEditorsPicks } from '@/data/EditorsPicks';
import { Link } from '@/libs/I18nNavigation';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';

// The board's widest name, in tiles. Longer names (the national parks) would shrink every tile.
const BOARD_WIDTH = 10;

/**
 * Lists the catalog places that fit the departures board, in a fixed shuffled order so the rows mix regions.
 * @returns Board-ready place names.
 */
const boardPlaces = () => {
  const names = DESTINATIONS.map((place) => place.city.toUpperCase()).filter(
    (name) => name.length <= BOARD_WIDTH && /^[A-Z ]+$/u.test(name),
  );

  // Stepping by a number that shares no factor with the length visits every name once.
  const step = names.length % 7 === 0 ? 5 : 7;

  return names.map((_, i) => names[(i * step) % names.length] ?? '');
};

type IndexPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: IndexPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'IndexPage' });

  return {
    title: t('meta_title'),
    description: t('meta_description'),
  };
}

export default async function IndexPage(props: IndexPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'IndexPage' });
  const picks = getEditorsPicks().slice(0, 3);

  return (
    <>
      <div className="home-fade" aria-hidden="true" />
      <section
        aria-labelledby="hero-title"
        className="grid items-center gap-10 py-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14 lg:py-10"
      >
        <div className="max-w-[660px]">
          <p className="inline-flex items-center gap-2.5 rounded-[4px] border border-rule bg-panel/90 px-3 py-1.5">
            <span className="size-2 rounded-full bg-spin" aria-hidden="true" />
            <span className="data text-xs font-bold tracking-[0.12em] text-paper uppercase">
              {t('hero_kicker')}
            </span>
          </p>
          <h1
            id="hero-title"
            className="display mt-5 text-[clamp(64px,11vw,148px)] leading-[0.88] font-bold tracking-[-0.01em]"
          >
            <span className="block">{t('hero_title_1')}</span>{' '}
            <span className="block text-spin">{t('hero_title_2')}</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-[clamp(18px,1.4vw,22px)] leading-[1.45] text-paper/85">
            {t('hero_body')}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/start" className={BUTTON_CLASS}>
              {t('hero_cta')}
            </Link>
            <Link href="/picks" className={QUIET_BUTTON_CLASS}>
              {t('hero_picks')}
            </Link>
          </div>
        </div>

        <DepartureHero
          places={boardPlaces()}
          statuses={t('board_statuses').split('|')}
          labels={{
            departures: t('board_departures'),
            gate: t('board_gate'),
            destination: t('board_destination'),
            status: t('board_status'),
            someday: t('board_someday'),
            boarding: t('board_boarding'),
            canceled: t('board_canceled'),
            remark: t('board_remark'),
          }}
        />
      </section>

      <InkDivider />
      <BudgetDial />
      <InkDivider />

      <section aria-labelledby="picks-title" className="py-20">
        <p className="field-label text-spin">{t('picks_title')}</p>
        <h2
          id="picks-title"
          className="display mt-3 text-[clamp(44px,5.6vw,80px)] leading-[0.9] font-bold"
        >
          {picks.length > 0 ? t('picks_heading') : t('picks_empty')}
        </h2>
        {picks.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((pick) => (
              <PickCard key={pick.slug} pick={pick} />
            ))}
          </div>
        )}
        <Link href="/picks" className={`${QUIET_BUTTON_CLASS} mt-8`}>
          {t('picks_cta')}
        </Link>
      </section>
    </>
  );
}
