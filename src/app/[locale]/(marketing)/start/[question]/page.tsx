import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { saveAnswerAction } from '@/actions/ProfileActions';
import { QuestionBody } from '@/components/site/QuestionBody';
import { findDestination } from '@/data/Destinations';
import { Link, redirect } from '@/libs/I18nNavigation';
import { readProfileId } from '@/libs/SiteCookies';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { isQuestionId } from '@/utils/Questionnaire';
import { QUESTIONS } from '@/validations/ProfileValidation';

type QuestionPageProps = {
  params: Promise<{ locale: string; question: string }>;
  searchParams: Promise<{ error?: string; from?: string; place?: string }>;
};

export async function generateMetadata(props: QuestionPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'QuestionPage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function QuestionPage(props: QuestionPageProps) {
  const { locale, question } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);

  if (!isQuestionId(question)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'QuestionPage' });
  const copy = await getTranslations({ locale, namespace: 'Questionnaire' });
  const answers = (await getProfileAnswers(readProfileId(await cookies()))) ?? {};

  // Must-haves are picked from the interests, so those come first.
  if (question === 'mustHaves' && !answers.interests) {
    redirect({ href: '/start/interests', locale });
  }

  const index = QUESTIONS.indexOf(question);
  const previous = QUESTIONS[index - 1];
  const fromProfile = query.from === 'profile';
  // A place pinned in the link (`?place=`) rides along through the questions to the trip request.
  const pinned = query.place ? findDestination(query.place)?.id : undefined;
  const pin = pinned ? `?place=${pinned}` : '';
  const backHref = previous ? `/start/${previous}${pin}` : `/start${pin}`;
  const error =
    query.error === 'required' || query.error === 'too_many' || query.error === undefined
      ? query.error
      : 'invalid';

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <p id="progress-label" className="field-label">
          {t('progress', { current: index + 1, total: QUESTIONS.length })}
        </p>
        <progress
          aria-labelledby="progress-label"
          value={index + 1}
          max={QUESTIONS.length}
          className="block h-2 w-full overflow-hidden rounded-full bg-flap [&::-moz-progress-bar]:bg-spin [&::-webkit-progress-bar]:bg-flap [&::-webkit-progress-value]:bg-spin"
        />
      </div>
      <div className="space-y-2">
        <h1
          id="question-title"
          className="font-display text-4xl leading-none font-bold uppercase sm:text-5xl"
        >
          {copy(`${question}_title`)}
        </h1>
        <p className="text-dim">{copy(`${question}_hint`)}</p>
      </div>
      {error && (
        <p role="alert" className="text-signal">
          {t(`error_${error}`)}
        </p>
      )}
      <form action={saveAnswerAction.bind(null, question)} aria-labelledby="question-title">
        {fromProfile && <input type="hidden" name="from" value="profile" />}
        {pinned && <input type="hidden" name="place" value={pinned} />}
        <QuestionBody question={question} answers={answers} fromProfile={fromProfile} />
      </form>
      <Link
        href={fromProfile ? '/profile' : backHref}
        className="inline-flex min-h-11 items-center text-dim underline hover:text-paper"
      >
        {fromProfile ? t('back_profile') : t('back')}
      </Link>
    </div>
  );
}
