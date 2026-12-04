import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { findDestination } from '@/data/Destinations';
import { Link, redirect } from '@/libs/I18nNavigation';
import { readProfileId } from '@/libs/SiteCookies';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { answeredCount, firstUnanswered } from '@/utils/Questionnaire';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';
import { QUESTIONS } from '@/validations/ProfileValidation';

type StartPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ place?: string }>;
};

export async function generateMetadata(props: StartPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'StartPage' });

  return { title: t('meta_title'), description: t('meta_description') };
}

export default async function StartPage(props: StartPageProps) {
  const { locale } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'StartPage' });
  const answers = (await getProfileAnswers(readProfileId(await cookies()))) ?? {};
  const next = firstUnanswered(answers);
  const answered = answeredCount(answers);
  // A place pinned in the link (`?place=`) rides along through the questions to the trip request.
  const pinned = query.place ? findDestination(query.place)?.id : undefined;
  const pin = pinned ? `?place=${pinned}` : '';

  if (!next) {
    redirect({ href: `/trip/new${pin}`, locale });

    return null;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <p className="field-label text-spin">{t('kicker')}</p>
      <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-7xl">
        {t('title')}
      </h1>
      <p className="text-lg">{t('body', { count: QUESTIONS.length })}</p>
      <div className="flex flex-wrap gap-4">
        <Link href={`/start/${next}${pin}`} className={BUTTON_CLASS}>
          {answered > 0 ? t('resume_cta', { answered, total: QUESTIONS.length }) : t('start_cta')}
        </Link>
        {answered > 0 && (
          <Link href="/profile" className={QUIET_BUTTON_CLASS}>
            {t('profile_cta')}
          </Link>
        )}
      </div>
      <p className="text-sm text-dim">{t('privacy_line')}</p>
    </div>
  );
}
