import { useLocale, useTranslations } from 'next-intl';
import { DESTINATIONS } from '@/data/Destinations';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import type { ProfileAnswers, QuestionId } from '@/validations/ProfileValidation';
import {
  ACCESSIBILITY_NEEDS,
  INTEREST_TAGS,
  MAX_MUST_HAVES,
} from '@/validations/ProfileValidation';
import { CheckChip } from './CheckChip';
import { choiceOptions } from './QuestionLabels';
import { TagQuestion } from './TagQuestion';

// Every catalog place, each with "Been lately" and "Never".
const PlacesQuestion = (props: { beenLately: string[]; never: string[]; submitLabel: string }) => {
  const t = useTranslations('Questionnaire');

  return (
    <div className="space-y-6">
      <ul className="divide-y divide-rule border-y border-rule">
        {DESTINATIONS.map((place) => (
          <li key={place.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-display text-xl uppercase">{place.city}</span>{' '}
              <span className="text-sm text-dim">{place.region}</span>
            </span>
            <span className="flex gap-2">
              <CheckChip
                name="been"
                value={place.id}
                label={t('places_been')}
                context={place.city}
                checked={props.beenLately.includes(place.id)}
              />
              <CheckChip
                name="never"
                value={place.id}
                label={t('places_never')}
                context={place.city}
                checked={props.never.includes(place.id)}
              />
            </span>
          </li>
        ))}
      </ul>
      <button type="submit" className={BUTTON_CLASS}>
        {props.submitLabel}
      </button>
    </div>
  );
};

// One tap answers it: each option is its own submit button, the saved answer marked.
const ChoiceQuestion = (props: {
  options: { value: string | number; label: string; detail?: string }[];
  current: string | number | undefined;
}) => {
  const t = useTranslations('Questionnaire');

  return (
    <div className="grid gap-3">
      {props.options.map((option) => (
        <button
          key={option.value}
          type="submit"
          name="value"
          value={option.value}
          className="flex min-h-16 flex-col items-start justify-center rounded-md border border-rule bg-flap px-4 py-3 text-left hover:border-spin focus-visible:border-spin"
        >
          <span className="font-display text-2xl font-semibold uppercase">{option.label}</span>
          {option.detail && <span className="text-sm text-dim">{option.detail}</span>}
          {props.current === option.value && (
            <span className="field-label mt-1 text-spin">{t('your_answer')}</span>
          )}
        </button>
      ))}
    </div>
  );
};

// The answer controls for one question, filled in with the saved answer.
export const QuestionBody = (props: {
  question: QuestionId;
  answers: ProfileAnswers;
  fromProfile: boolean;
}) => {
  const t = useTranslations('Questionnaire');
  const locale = useLocale();
  const submitLabel = props.fromProfile ? t('save') : t('next');

  if (props.question === 'places') {
    return (
      <PlacesQuestion
        beenLately={props.answers.places?.value.beenLately ?? []}
        never={props.answers.places?.value.never ?? []}
        submitLabel={submitLabel}
      />
    );
  }

  if (props.question === 'interests' || props.question === 'mustHaves') {
    const tags =
      props.question === 'interests' ? INTEREST_TAGS : (props.answers.interests?.value ?? []);

    return (
      <TagQuestion
        options={tags.map((tag) => ({ value: tag, label: t(`tag_${tag}`) }))}
        checked={props.answers[props.question]?.value ?? []}
        submitLabel={submitLabel}
        max={props.question === 'mustHaves' ? MAX_MUST_HAVES : undefined}
      />
    );
  }

  if (props.question === 'accessibility') {
    return (
      <TagQuestion
        options={ACCESSIBILITY_NEEDS.map((need) => ({ value: need, label: t(`need_${need}`) }))}
        checked={props.answers.accessibility?.value ?? []}
        submitLabel={submitLabel}
      />
    );
  }

  return (
    <ChoiceQuestion
      options={choiceOptions(t, props.question, locale)}
      current={props.answers[props.question]?.value}
    />
  );
};
