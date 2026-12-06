'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BUTTON_CLASS } from '@/utils/SiteConfig';
import { CheckChip } from './CheckChip';

// The checkboxes of a pick-several question, then the button that saves them. With a `max`, the rest lock once that
// many are ticked; the server still refuses more, for a browser without JavaScript.
export const TagQuestion = (props: {
  options: { value: string; label: string }[];
  checked: string[];
  submitLabel: string;
  max?: number;
}) => {
  const t = useTranslations('Questionnaire');
  const [picked, setPicked] = useState(props.checked);
  const full = props.max !== undefined && picked.length >= props.max;

  return (
    <div className="space-y-6">
      {props.max !== undefined && (
        <p className="field-label" aria-live="polite">
          {t('picked', { count: picked.length, max: props.max })}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {props.options.map((option) => (
          <CheckChip
            key={option.value}
            name="value"
            value={option.value}
            label={option.label}
            checked={props.checked.includes(option.value)}
            disabled={full && !picked.includes(option.value)}
            onChange={(checked) => {
              setPicked(
                checked
                  ? [...picked, option.value]
                  : picked.filter((value) => value !== option.value),
              );
            }}
          />
        ))}
      </div>
      <button type="submit" className={BUTTON_CLASS}>
        {props.submitLabel}
      </button>
    </div>
  );
};
