import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { PackageDetails } from '@/components/site/PackageDetails';
import { PickPricingForm } from '@/components/site/PickPricingForm';
import { AIRPORTS } from '@/data/Airports';
import { findEditorsPick } from '@/data/EditorsPicks';
import { Link } from '@/libs/I18nNavigation';
import type { TripBuild } from '@/libs/TripBuild';
import { getBuild } from '@/libs/TripBuild';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { addDays } from '@/utils/SiteFormat';

type PickPageProps = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ build?: string }>;
};

// A pick is priced 3 weeks out by default, for its ideal number of nights.
const DEFAULT_LEAD_DAYS = 21;

export async function generateMetadata(props: PickPageProps): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const t = await getTranslations({ locale, namespace: 'PickPage' });
  const pick = findEditorsPick(slug);

  return {
    title: pick ? t('meta_title', { title: pick.title }) : t('meta_fallback'),
    description: pick?.note,
  };
}

// The priced pick, from a build made for it: the package and a button to book it, or why nothing fit.
const PricedPick = async (props: { build: TripBuild; locale: string }) => {
  const t = await getTranslations({ locale: props.locale, namespace: 'PickPage' });
  const pkg = props.build.result?.packages[0];

  if (props.build.status === 'running') {
    return (
      <p>
        {t('still_pricing')}{' '}
        <Link
          href={`/picks/${props.build.request.pick ?? ''}?build=${props.build.id}`}
          className="text-spin underline"
        >
          {t('refresh')}
        </Link>
      </p>
    );
  }

  if (!pkg) {
    return <p className="text-lg">{t('nothing_fits')}</p>;
  }

  return (
    <div className="space-y-6">
      <PackageDetails pkg={pkg} />
      <Link href={`/trip/${props.build.id}/0`} className={BUTTON_CLASS}>
        {t('book_cta')}
      </Link>
    </div>
  );
};

export default async function PickPage(props: PickPageProps) {
  const { locale, slug } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'PickPage' });
  const pick = findEditorsPick(slug);

  if (!pick) {
    notFound();
  }

  const found = query.build ? await getBuild(query.build) : undefined;
  const build = found?.kind === 'pick' && found.request.pick === slug ? found : undefined;
  const earliest = addDays(new Date().toISOString().slice(0, 10), DEFAULT_LEAD_DAYS);
  const dates =
    pick.dates && pick.dates.checkin >= earliest
      ? pick.dates
      : { checkin: earliest, checkout: addDays(earliest, pick.nights[1]) };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_28rem]">
      <article className="space-y-6">
        <div className="relative aspect-[3/2] overflow-hidden rounded">
          <Image
            src={pick.photo.src}
            alt={pick.photo.alt}
            fill
            unoptimized
            priority
            className="object-cover"
          />
        </div>
        <p className="text-xs text-dim">{t('photo_credit', { credit: pick.photo.credit })}</p>
        <div>
          <p className="field-label text-spin">
            {pick.place.city}, {pick.place.region}
          </p>
          <h1 className="mt-2 font-display text-5xl leading-none font-bold uppercase sm:text-6xl">
            {pick.title}
          </h1>
        </div>
        <p className="text-lg">{pick.note}</p>
        <p className="font-data text-sm text-dim">
          {t('nights', { min: pick.nights[0], max: pick.nights[2] })}
        </p>
        {pick.place.country !== 'US' && <p className="text-dim">{t('passport')}</p>}
        {pick.dayIdeas.length > 0 && (
          <section>
            <h2 className="field-label text-dim">{t('day_ideas')}</h2>
            <ul className="mt-2 list-inside list-disc space-y-1 marker:text-spin">
              {pick.dayIdeas.map((idea) => (
                <li key={idea}>{idea}</li>
              ))}
            </ul>
          </section>
        )}
      </article>
      <section aria-labelledby="price-title" className="space-y-6">
        <h2 id="price-title" className="font-display text-3xl font-bold uppercase">
          {build ? t('priced_title') : t('price_title')}
        </h2>
        {build && <PricedPick build={build} locale={locale} />}
        <div className={build ? 'border-t border-rule pt-6' : ''}>
          {build && <h3 className="field-label mb-4 text-dim">{t('other_dates')}</h3>}
          <PickPricingForm
            slug={pick.slug}
            airport={pick.place.airport}
            areaName={pick.hotel.area.name}
            airports={AIRPORTS}
            defaults={dates}
            nights={pick.nights}
          />
        </div>
      </section>
    </div>
  );
}
