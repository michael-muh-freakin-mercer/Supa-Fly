import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PickCard } from '@/components/site/PickCard';
import { getEditorsPicks } from '@/data/EditorsPicks';
import { Link } from '@/libs/I18nNavigation';
import { BUTTON_CLASS } from '@/utils/SiteConfig';

type PicksPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: PicksPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'PicksPage' });

  return { title: t('meta_title'), description: t('meta_description') };
}

export default async function PicksPage(props: PicksPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'PicksPage' });
  const picks = getEditorsPicks();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-5xl font-bold uppercase sm:text-7xl">{t('title')}</h1>
      <p className="max-w-xl text-dim">{t('intro')}</p>
      {picks.length === 0 ? (
        <div className="space-y-4">
          <p className="text-lg">{t('empty')}</p>
          <Link href="/start" className={BUTTON_CLASS}>
            {t('empty_cta')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((pick) => (
            <PickCard key={pick.slug} pick={pick} />
          ))}
        </div>
      )}
    </div>
  );
}
