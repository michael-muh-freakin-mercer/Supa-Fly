import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SpinGame } from '@/components/spin/SpinGame';
import { DESTINATIONS } from '@/data/Destinations';

type SpinPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: SpinPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'SpinPage' });

  return { title: t('meta_title'), description: t('meta_description') };
}

export default async function SpinPage(props: SpinPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'SpinPage' });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-center">
        <h1 className="font-display text-5xl font-bold uppercase sm:text-7xl">{t('title')}</h1>
        <p className="mt-2 text-lg text-dim">{t('intro')}</p>
      </div>
      <SpinGame
        idPrefix="spin-page"
        places={DESTINATIONS.map((place) => ({
          id: place.id,
          city: place.city,
          lat: place.lat,
          lon: place.lon,
        }))}
      />
    </div>
  );
}
