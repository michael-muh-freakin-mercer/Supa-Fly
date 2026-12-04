import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/libs/I18nNavigation';
import type { EditorsPick } from '@/validations/EditorsPickValidation';

// One editors' pick on a list: the photo, the title and place, our note, and a nudge to price it. Never an estimate.
export const PickCard = (props: { pick: EditorsPick }) => {
  const t = useTranslations('PickCard');
  const { pick } = props;

  return (
    <Link
      href={`/picks/${pick.slug}`}
      className="group block overflow-hidden rounded border border-rule bg-panel hover:border-spin"
    >
      <div className="relative aspect-[3/2]">
        <Image
          src={pick.photo.src}
          alt={pick.photo.alt}
          fill
          unoptimized
          className="object-cover"
        />
      </div>
      <div className="space-y-2 p-4">
        <p className="field-label text-dim">
          {pick.place.city}, {pick.place.region}
        </p>
        <h3 className="font-display text-2xl leading-tight font-bold uppercase group-hover:text-spin">
          {pick.title}
        </h3>
        <p className="text-sm text-dim">{pick.note}</p>
        <p className="font-data text-sm text-spin">{t('price_prompt')}</p>
      </div>
    </Link>
  );
};
