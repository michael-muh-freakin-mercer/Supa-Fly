import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { TripRequestForm } from '@/components/site/TripRequestForm';
import { AIRPORTS } from '@/data/Airports';
import { findDestination } from '@/data/Destinations';
import { Link, redirect } from '@/libs/I18nNavigation';
import { readProfileId } from '@/libs/SiteCookies';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { addDays } from '@/utils/SiteFormat';
import { completeProfile } from '@/validations/ProfileValidation';

type TripRequestPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    place?: string;
    checkin?: string;
    checkout?: string;
    origin?: string;
    budget?: string;
  }>;
};

// A trip starts 3 weeks out by default, for 3 nights or the pinned place's ideal.
const DEFAULT_LEAD_DAYS = 21;
const DEFAULT_NIGHTS = 3;

/**
 * Keeps a query value only when it's a calendar day.
 * @param value - The query value.
 * @returns The day, or undefined.
 */
const dayOrUndefined = (value: string | undefined) =>
  value && /^\d{4}-\d{2}-\d{2}$/u.test(value) ? value : undefined;

export async function generateMetadata(props: TripRequestPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'TripRequestPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function TripRequestPage(props: TripRequestPageProps) {
  const { locale } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'TripRequestPage' });
  const answers = await getProfileAnswers(readProfileId(await cookies()));
  const profile = answers && completeProfile(answers);
  const pinned = query.place ? findDestination(query.place) : undefined;

  if (!profile) {
    redirect({ href: pinned ? `/start?place=${pinned.id}` : '/start', locale });

    return null;
  }

  const checkin =
    dayOrUndefined(query.checkin) ??
    addDays(new Date().toISOString().slice(0, 10), DEFAULT_LEAD_DAYS);
  const checkout =
    dayOrUndefined(query.checkout) ?? addDays(checkin, pinned?.nights[1] ?? DEFAULT_NIGHTS);

  return (
    <div className="max-w-xl space-y-6">
      <p className="field-label text-spin">{t('kicker')}</p>
      <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-6xl">
        {t('title')}
      </h1>
      <p className="text-lg">{t('intro')}</p>
      {pinned && <p className="font-data text-spin">{t('pinned', { city: pinned.city })}</p>}
      <TripRequestForm
        airports={AIRPORTS}
        defaults={{
          checkin,
          checkout,
          origin: AIRPORTS.some((airport) => airport.code === query.origin)
            ? (query.origin ?? '')
            : '',
          budget: query.budget && /^\d{3,5}$/u.test(query.budget) ? query.budget : '',
        }}
        adults={profile.party === 'couple' ? 2 : 1}
        pinned={pinned?.id}
      />
      <p className="text-sm text-dim">
        {t.rich('profile_line', {
          link: (chunks) => (
            <Link href="/profile" className="text-spin underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
