import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { Link } from '@/libs/I18nNavigation';
import { readProfileId } from '@/libs/SiteCookies';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { answeredCount, firstUnanswered } from '@/utils/Questionnaire';
import { BUTTON_CLASS, QUIET_BUTTON_CLASS } from '@/utils/SiteConfig';
import { QUESTIONS } from '@/validations/ProfileValidation';

type StartPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: StartPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'StartPage' });

  return { title: t('meta_title'), description: t('meta_description') };
}

export default async function StartPage(props: StartPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'StartPage' });
  const answers = (await getProfileAnswers(readProfileId(await cookies()))) ?? {};
  const next = firstUnanswered(answers);
  const answered = answeredCount(answers);

  return (
    <div className="max-w-2xl space-y-6">
      <p className="field-label text-spin">{t('kicker')}</p>
      <h1 className="font-display text-5xl leading-none font-bold uppercase sm:text-7xl">
        {next ? t('title') : t('done_title')}
      </h1>
      <p className="text-lg">{next ? t('body', { count: QUESTIONS.length }) : t('done_body')}</p>
      <div className="flex flex-wrap gap-4">
        {next && (
          <Link href={`/start/${next}`} className={BUTTON_CLASS}>
            {answered > 0 ? t('resume_cta', { answered, total: QUESTIONS.length }) : t('start_cta')}
          </Link>
        )}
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
