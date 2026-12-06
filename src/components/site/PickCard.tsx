import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/libs/I18nNavigation';
import type { EditorsPick } from '@/validations/EditorsPickValidation';
import { isBookablePick } from '@/validations/EditorsPickValidation';

// One editors' pick on a list, printed like a pass: the photo, the place and title, our note, and a stub to price it
// or, when we don't book it, to read it.
// Never an estimate.
export const PickCard = (props: { pick: EditorsPick }) => {
  const t = useTranslations('PickCard');
  const { pick } = props;

  return (
    <Link href={`/picks/${pick.slug}`} className="card-stock group block">
      <div className="panel flex h-full flex-col overflow-hidden transition-colors group-hover:border-spin/60">
        <div className="relative aspect-[3/2] overflow-hidden">
          <Image
            src={pick.photo.src}
            alt={pick.photo.alt}
            fill
            unoptimized
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(transparent,rgb(14_13_11/0.75))]" />
          <span className="data absolute bottom-3 left-4 rounded-[3px] bg-board/80 px-2 py-1 text-xs font-bold tracking-[0.1em] text-paper uppercase">
            {pick.place.city}, {pick.place.region}
          </span>
        </div>
        <div className="flex-1 space-y-2 p-5">
          <h3 className="display text-[26px] leading-[1.02] font-bold group-hover:text-spin">
            {pick.title}
          </h3>
          <p className="line-clamp-3 text-sm text-dim">{pick.note}</p>
        </div>
        <div className="perf" />
        <p className="data px-5 pt-1 pb-4 text-xs font-bold tracking-[0.1em] text-spin uppercase">
          {isBookablePick(pick) ? t('price_prompt') : t('read_prompt')} →
        </p>
      </div>
    </Link>
  );
};
