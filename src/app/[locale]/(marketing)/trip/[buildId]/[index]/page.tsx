import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PackageDetails } from '@/components/site/PackageDetails';
import { TravelerForm } from '@/components/site/TravelerForm';
import { WhyLine } from '@/components/site/WhyLine';
import { getPackage } from '@/libs/SiteBooking';

type PackagePageProps = {
  params: Promise<{ locale: string; buildId: string; index: string }>;
};

export async function generateMetadata(props: PackagePageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'PackagePage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function PackagePage(props: PackagePageProps) {
  const { locale, buildId, index } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'PackagePage' });
  const position = Number(index);
  const pkg = Number.isInteger(position) ? await getPackage(buildId, position) : undefined;

  if (!pkg) {
    notFound();
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_28rem]">
      <div>
        <p className="field-label text-spin">{pkg.place.region}</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold uppercase sm:text-7xl">
          {pkg.place.city}
        </h1>
        {pkg.why && (
          <div className="mt-4 max-w-xl text-lg">
            <WhyLine why={pkg.why} city={pkg.place.city} checkin={pkg.checkin} />
          </div>
        )}
        <div className="mt-8">
          <PackageDetails pkg={pkg} />
        </div>
      </div>
      <section aria-labelledby="book-title">
        <h2 id="book-title" className="font-display text-3xl font-bold uppercase">
          {t('book_title')}
        </h2>
        <p className="mt-2 mb-6 text-dim">{t('book_body')}</p>
        <TravelerForm
          buildId={buildId}
          index={position}
          adults={pkg.adults}
          flightLabel={`${pkg.origin} → ${pkg.place.airport}`}
          hotelLabel={pkg.hotels[0]?.name ?? pkg.place.city}
        />
      </section>
    </div>
  );
}
