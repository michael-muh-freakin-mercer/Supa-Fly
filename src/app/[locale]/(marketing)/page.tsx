import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PickCard } from '@/components/site/PickCard';
import { SpinGame } from '@/components/spin/SpinGame';
import { DESTINATIONS } from '@/data/Destinations';
import { getEditorsPicks } from '@/data/EditorsPicks';
import { Link } from '@/libs/I18nNavigation';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';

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
      <section aria-labelledby="hero-title" className="py-8 sm:py-16">
        <p className="field-label text-spin">{t('hero_kicker')}</p>
        <h1
          id="hero-title"
          className="mt-3 font-display text-6xl leading-none font-bold uppercase sm:text-8xl"
        >
          {t('hero_title')}
        </h1>
        <p className="mt-6 max-w-xl text-lg text-paper">{t('hero_body')}</p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link href="/start" className={BUTTON_CLASS}>
            {t('hero_cta')}
          </Link>
          <span className="scrawl text-3xl" aria-hidden="true">
            {t('hero_scrawl')}
          </span>
        </div>
        <p className="mt-4 text-sm text-dim">{t('hero_promise')}</p>
      </section>

      <section aria-labelledby="picks-title" className="border-t border-rule py-10">
        <h2 id="picks-title" className="font-display text-4xl font-bold uppercase">
          {t('picks_title')}
        </h2>
        <p className="mt-2 max-w-xl text-dim">
          {picks.length > 0 ? t('picks_body') : t('picks_empty')}
        </p>
        {picks.length > 0 && (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((pick) => (
              <PickCard key={pick.slug} pick={pick} />
            ))}
          </div>
        )}
        <Link href="/picks" className={`${QUIET_BUTTON_CLASS} mt-6`}>
          {t('picks_cta')}
        </Link>
      </section>

      <section aria-labelledby="spin-title" className="border-t border-rule py-10">
        <h2 id="spin-title" className="font-display text-3xl font-bold uppercase">
          {t('spin_title')}
        </h2>
        <p className="mt-2 max-w-xl text-dim">{t('spin_body')}</p>
        <div className="mx-auto mt-6 max-w-2xl">
          <SpinGame
            compact
            idPrefix="home-spin"
            places={DESTINATIONS.map((place) => ({
              id: place.id,
              city: place.city,
              lat: place.lat,
              lon: place.lon,
            }))}
          />
        </div>
      </section>
    </>
  );
}
