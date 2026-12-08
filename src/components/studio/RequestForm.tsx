import { getTranslations } from 'next-intl/server';
import { requestChangeAction } from '@/actions/StudioActions';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { REQUEST_MAX } from '@/validations/StudioValidation';
import { ActionForm } from './ActionForm';

// Describes a design change in plain words. Claude makes it on a new branch, and it shows up as an open change.
export const RequestForm = async (props: { className?: string }) => {
  const t = await getTranslations('StudioPage');

  return (
    <DashboardCard title={t('request_title')} className={props.className}>
      <ActionForm
        action={requestChangeAction}
        label={t('request_send')}
        pendingLabel={t('request_sending')}
        tone="primary"
        className="mt-4 flex flex-col gap-3"
      >
        <label htmlFor="studio-request" className="text-sm text-zinc-400">
          {t('request_label')}
        </label>
        <textarea
          id="studio-request"
          name="request"
          required
          maxLength={REQUEST_MAX}
          rows={3}
          className="field-sizing-content min-h-24 w-full rounded-lg border border-white/10 bg-zinc-900 p-3 text-sm text-zinc-100"
        />
        <p className="text-xs text-zinc-400">{t('request_public_note')}</p>
      </ActionForm>
    </DashboardCard>
  );
};
