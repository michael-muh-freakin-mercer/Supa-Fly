import { useLocale, useTranslations } from 'next-intl';
import { whyQuote } from '@/utils/Shortlist';
import type { WhyItFits } from '@/utils/SitePackage';

// The one line on why a built trip fits, quoting the traveler's own answers (SpinTrip docs/DECISIONS.md, D-011).
export const WhyLine = (props: { why: WhyItFits; city: string; checkin: string }) => {
  const t = useTranslations('WhyLine');
  const tags = useTranslations('Questionnaire');
  const locale = useLocale();
  const quote = whyQuote(props.why);
  const quoted = new Intl.ListFormat(locale).format(
    quote.tags.map((tag) => tags(`tag_${tag}`).toLocaleLowerCase(locale)),
  );
  const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${props.checkin}T00:00:00Z`),
  );
  const values = { tags: quoted, count: quote.tags.length, city: props.city };
  const quoteLine = quote.kind === 'must_haves' ? t('must_haves', values) : t('interests', values);
  const opener = quote.tags.length === 0 ? t('fallback', { city: props.city }) : quoteLine;

  return (
    <p className="text-paper">
      {[
        opener,
        props.why.bestMonth ? t('best_month', { month }) : undefined,
        props.why.pinned ? t('pinned') : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
    </p>
  );
};
