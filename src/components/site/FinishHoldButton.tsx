'use client';

import { useTranslations } from 'next-intl';
import { holdTripHotel } from '@/actions/SiteCheckoutActions';
import { useRouter } from '@/libs/I18nNavigation';
import { BUTTON_CLASS } from '@/utils/SiteConfig';

// Finishes a hold that stopped after the flight, such as when the traveler left the page mid-hold.
export const FinishHoldButton = (props: { reference: string }) => {
  const t = useTranslations('FinishHoldButton');
  const router = useRouter();

  return (
    <form
      action={async () => {
        await holdTripHotel(props.reference);
        router.refresh();
      }}
    >
      <button type="submit" className={BUTTON_CLASS}>
        {t('label')}
      </button>
    </form>
  );
};
