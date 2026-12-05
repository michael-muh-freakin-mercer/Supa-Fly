'use server';

import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { findDestination } from '@/data/Destinations';
import { redirect } from '@/libs/I18nNavigation';
import { forgetProfile, readProfileId, rememberProfile } from '@/libs/SiteCookies';
import { deleteProfile, getProfileAnswers, saveProfileAnswers } from '@/libs/TravelerProfile';
import { firstUnanswered, isQuestionId } from '@/utils/Questionnaire';
import { mergeAnswer, readAnswerForm } from '@/validations/ProfileValidation';

/**
 * Saves one answer, then moves on: to the next question not answered yet, or back to the profile when the answer was
 * changed from there. With every question answered it goes to the start, which sends the traveler on.
 * @param question - The question.
 * @param formData - Its form, with `from=profile` when changed from the profile page.
 */
export const saveAnswerAction = async (question: string, formData: FormData) => {
  const locale = await getLocale();

  if (!isQuestionId(question)) {
    redirect({ href: '/start', locale });

    return;
  }

  const store = await cookies();
  const id = readProfileId(store);
  const fromProfile = formData.get('from') === 'profile';
  const place = formData.get('place');
  const pinned = typeof place === 'string' ? findDestination(place)?.id : undefined;
  const pin = pinned ? { place: pinned } : {};
  const merged = mergeAnswer({
    answers: (await getProfileAnswers(id)) ?? {},
    question,
    value: readAnswerForm(question, formData),
    now: new Date(),
  });

  if ('error' in merged) {
    redirect({
      href: {
        pathname: `/start/${question}`,
        query: { error: merged.error, ...(fromProfile ? { from: 'profile' } : {}), ...pin },
      },
      locale,
    });

    return;
  }

  const savedId = await saveProfileAnswers({ id, answers: merged.answers });

  if (savedId !== id) {
    rememberProfile(store, savedId);
  }

  const next = firstUnanswered(merged.answers);

  if (fromProfile) {
    redirect({ href: '/profile', locale });
  }

  redirect({ href: { pathname: next ? `/start/${next}` : '/start', query: pin }, locale });
};

/**
 * Deletes this browser's profile and forgets it, then says so on the profile page.
 */
export const deleteProfileAction = async () => {
  const store = await cookies();
  const id = readProfileId(store);

  if (id) {
    await deleteProfile(id);
  }

  forgetProfile(store);
  redirect({ href: { pathname: '/profile', query: { deleted: '1' } }, locale: await getLocale() });
};
