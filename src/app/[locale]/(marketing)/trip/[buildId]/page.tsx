import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AutoRefresh } from '@/components/site/AutoRefresh';
import { BuildBoard } from '@/components/site/BuildBoard';
import { BuiltTripCard } from '@/components/site/BuiltTripCard';
import { NothingFits } from '@/components/site/NothingFits';
import { getPathname, Link } from '@/libs/I18nNavigation';
import { buildAgeMs, getBuild } from '@/libs/TripBuild';
import { BUTTON_CLASS } from '@/utils/SiteConfig';

type BuildPageProps = {
  params: Promise<{ locale: string; buildId: string }>;
};

// The waiting page re-renders this often while the build runs.
const POLL_MS = 2000;

// A build still running after this long has died; the page stops waiting for it.
const STALE_MS = 90_000;

export async function generateMetadata(props: BuildPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'BuildPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function BuildPage(props: BuildPageProps) {
  const { locale, buildId } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'BuildPage' });
  const build = await getBuild(buildId);

  if (!build || build.kind !== 'build') {
    notFound();
  }

  const elapsedMs = buildAgeMs(build);

  if (build.status === 'running' && elapsedMs < STALE_MS) {
    return (
      <div className="max-w-xl space-y-6">
        <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-6xl">
          {t('running_title')}
        </h1>
        <p className="text-lg">{t('running_body')}</p>
        <BuildBoard progress={build.progress} elapsedSeconds={Math.floor(elapsedMs / 1000)} />
        <AutoRefresh everyMs={POLL_MS} />
      </div>
    );
  }

  if (!build.result) {
    return (
      <div className="max-w-xl space-y-6">
        <h1 className="font-display text-5xl font-bold uppercase">{t('failed_title')}</h1>
        <p className="text-lg">{t('failed_body')}</p>
        <Link href="/trip/new" className={BUTTON_CLASS}>
          {t('failed_cta')}
        </Link>
      </div>
    );
  }

  const { packages } = build.result;

  return (
    <div className="space-y-8">
      <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-6xl">
        {packages.length > 0 ? t('done_title', { count: packages.length }) : t('none_title')}
      </h1>
      {packages.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg, index) => (
            <BuiltTripCard key={pkg.place.id} pkg={pkg} href={`/trip/${build.id}/${index}`} />
          ))}
        </div>
      ) : (
        <NothingFits
          result={build.result}
          request={build.request}
          action={getPathname({ href: '/trip/new', locale })}
        />
      )}
    </div>
  );
}
