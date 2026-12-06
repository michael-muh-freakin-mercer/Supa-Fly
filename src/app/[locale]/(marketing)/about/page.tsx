import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SITE_LINKS } from '@/utils/SiteConfig';

type AboutPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: AboutPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'AboutPage' });

  return {
    title: t('meta_title'),
    description: t('meta_description'),
  };
}

export default async function AboutPage(props: AboutPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'AboutPage' });

  return (
    <article className="max-w-2xl py-8">
      <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-7xl">
        {t('title')}
      </h1>
      <div className="mt-8 space-y-5 text-lg">
        <p>{t('reasons')}</p>
        <p>{t('dare')}</p>
        <p>{t('what_we_sell')}</p>
        <p>{t('who_its_for')}</p>
        <p>{t('how_it_works')}</p>
      </div>
      <p className="mt-10 text-dim">
        {t.rich('support', {
          email: (chunks) => (
            <a href={`mailto:${SITE_LINKS.support}`} className="text-spin underline">
              {chunks}
            </a>
          ),
        })}
      </p>
    </article>
  );
}
