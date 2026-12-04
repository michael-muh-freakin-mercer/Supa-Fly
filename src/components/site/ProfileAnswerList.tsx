import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/libs/I18nNavigation';
import type { ProfileAnswers } from '@/validations/ProfileValidation';
import { QUESTIONS } from '@/validations/ProfileValidation';
import { answerText } from './QuestionLabels';

// Every question with the traveler's answer and a link to change it.
export const ProfileAnswerList = (props: { answers: ProfileAnswers }) => {
  const t = useTranslations('Questionnaire');
  const locale = useLocale();

  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {QUESTIONS.map((question) => (
        <div
          key={question}
          className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr_auto] sm:items-center sm:gap-4"
        >
          <dt className="field-label">{t(`${question}_short`)}</dt>
          <dd>
            {answerText({ t, locale, question, answers: props.answers }) ?? (
              <span className="text-dim">{t('not_answered')}</span>
            )}
          </dd>
          <dd>
            <Link
              href={`/start/${question}?from=profile`}
              aria-label={t('change_named', { question: t(`${question}_short`) })}
              className="inline-flex min-h-11 items-center text-spin underline"
            >
              {t('change')}
            </Link>
          </dd>
        </div>
      ))}
    </dl>
  );
};
