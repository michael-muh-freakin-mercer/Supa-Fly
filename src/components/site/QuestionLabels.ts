import type { useTranslations } from 'next-intl';
import { findDestination } from '@/data/Destinations';
import { formatMoney } from '@/utils/SiteFormat';
import type { ChoiceQuestion, ProfileAnswers, QuestionId } from '@/validations/ProfileValidation';
import { CHOICE_OPTIONS, COMFORT_LEVELS } from '@/validations/ProfileValidation';

type QuestionnaireT = ReturnType<typeof useTranslations<'Questionnaire'>>;

type ChoiceOption = { value: string | number; label: string; detail?: string };

/**
 * Describes a comfort step: its fewest stars and rough nightly price.
 * @param t - The questionnaire's copy.
 * @param level - The step.
 * @param locale - The page's locale.
 * @returns The line under the step's name.
 */
const comfortDetail = (t: QuestionnaireT, level: keyof typeof COMFORT_LEVELS, locale: string) => {
  const { starFloor, nightlyDollars } = COMFORT_LEVELS[level];
  const dollars = (amount: number) => formatMoney(amount * 100, { currency: 'USD', locale });
  const [min, max] = nightlyDollars;

  return max === undefined
    ? t('comfort_detail_open', { stars: starFloor, min: dollars(min) })
    : t('comfort_detail', { stars: starFloor, min: dollars(min), max: dollars(max) });
};

/**
 * Lists a one-tap question's options with their copy.
 * @param t - The questionnaire's copy.
 * @param question - The question.
 * @param locale - The page's locale.
 * @returns The options, in the order they're shown.
 */
export const choiceOptions = (
  t: QuestionnaireT,
  question: ChoiceQuestion,
  locale: string,
): ChoiceOption[] => {
  if (question === 'party') {
    return CHOICE_OPTIONS.party.map((value) => ({ value, label: t(`party_${value}`) }));
  }

  if (question === 'pace') {
    return CHOICE_OPTIONS.pace.map((value) => ({ value, label: t(`pace_${value}`) }));
  }

  if (question === 'clock') {
    return CHOICE_OPTIONS.clock.map((value) => ({ value, label: t(`clock_${value}`) }));
  }

  if (question === 'comfort') {
    return CHOICE_OPTIONS.comfort.map((value) => ({
      value,
      label: t(`comfort_${value}`),
      detail: comfortDetail(t, value, locale),
    }));
  }

  if (question === 'hotelStyle') {
    return CHOICE_OPTIONS.hotelStyle.map((value) => ({ value, label: t(`hotelStyle_${value}`) }));
  }

  if (question === 'maxFlightHours') {
    return CHOICE_OPTIONS.maxFlightHours.map((value) => ({
      value,
      label: t(`maxFlightHours_${value}`),
    }));
  }

  if (question === 'stops') {
    return CHOICE_OPTIONS.stops.map((value) => ({ value, label: t(`stops_${value}`) }));
  }

  return CHOICE_OPTIONS.redEyes.map((value) => ({ value, label: t(`redEyes_${value}`) }));
};

/**
 * Says a saved answer in words, for the profile page.
 * @param options - The questionnaire's copy, the locale, the question and the answers.
 * @returns The answer in words, or undefined when it isn't answered yet.
 */
export const answerText = (options: {
  t: QuestionnaireT;
  locale: string;
  question: QuestionId;
  answers: ProfileAnswers;
}) => {
  const { t, locale, question, answers } = options;
  const list = (items: string[]) =>
    items.length > 0 ? new Intl.ListFormat(locale).format(items) : t('none');

  if (question === 'places') {
    const places = answers.places?.value;
    const cities = (ids: string[]) => list(ids.map((id) => findDestination(id)?.city ?? id));

    return (
      places && t('places_answer', { been: cities(places.beenLately), never: cities(places.never) })
    );
  }

  if (question === 'interests' || question === 'mustHaves') {
    const tags = answers[question]?.value;

    return tags && list(tags.map((tag) => t(`tag_${tag}`)));
  }

  if (question === 'accessibility') {
    const needs = answers.accessibility?.value;

    return (
      needs &&
      (needs.length > 0 ? list(needs.map((need) => t(`need_${need}`))) : t('nothing_needed'))
    );
  }

  const value = answers[question]?.value;

  return choiceOptions(t, question, locale).find((option) => option.value === value)?.label;
};
