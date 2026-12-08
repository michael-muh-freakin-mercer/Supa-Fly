import { getTranslations } from 'next-intl/server';
import {
  discardChangeAction,
  publishChangeAction,
  reviseChangeAction,
} from '@/actions/StudioActions';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import type { StudioChange } from '@/libs/StudioGitHub';
import { changeActions } from '@/utils/Studio';
import { REQUEST_MAX } from '@/validations/StudioValidation';
import { ActionForm } from './ActionForm';

const STATE_TONE = {
  working: 'text-sky-300',
  building: 'text-amber-300',
  ready: 'text-emerald-400',
  failed: 'text-red-400',
  out_of_date: 'text-orange-300',
} as const;

export const ChangeList = async (props: { changes: StudioChange[]; className?: string }) => {
  const t = await getTranslations('StudioPage');
  const stateLabel = {
    working: t('state_working'),
    building: t('state_building'),
    ready: t('state_ready'),
    failed: t('state_failed'),
    out_of_date: t('state_out_of_date'),
  };

  return (
    <DashboardCard title={t('changes_title')} className={props.className}>
      {props.changes.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-400">{t('no_changes')}</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/5">
          {props.changes.map((change) => (
            <li key={change.branch} className="flex flex-wrap items-center gap-3 py-3">
              <p className="min-w-0 flex-1 basis-48 truncate">{change.title}</p>
              <p className={`text-sm ${STATE_TONE[change.state]}`}>{stateLabel[change.state]}</p>

              <div className="flex flex-wrap items-center gap-2">
                {changeActions(change).preview && change.previewUrl && (
                  <a
                    href={change.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-10 items-center rounded-full border border-white/10 px-4 text-sm hover:bg-zinc-800"
                  >
                    {t('preview')} ↗
                  </a>
                )}
                {changeActions(change).log && change.logUrl && (
                  <a
                    href={change.logUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-zinc-400 underline hover:text-white"
                  >
                    {t('log')}
                  </a>
                )}
                {changeActions(change).publish && (
                  <ActionForm
                    action={publishChangeAction}
                    label={t('publish')}
                    pendingLabel={t('publishing')}
                    tone="primary"
                  >
                    <input type="hidden" name="branch" value={change.branch} />
                  </ActionForm>
                )}
                {changeActions(change).discard && (
                  <ActionForm
                    action={discardChangeAction}
                    label={t('discard')}
                    pendingLabel={t('discarding')}
                  >
                    <input type="hidden" name="branch" value={change.branch} />
                  </ActionForm>
                )}
              </div>

              {changeActions(change).revise && (
                <details className="basis-full">
                  <summary className="cursor-pointer text-sm text-zinc-400 hover:text-white">
                    {t('revise')}
                  </summary>
                  <ActionForm
                    action={reviseChangeAction}
                    label={t('revise_send')}
                    pendingLabel={t('revise_sending')}
                    className="mt-2 flex flex-col gap-2"
                  >
                    <input type="hidden" name="branch" value={change.branch} />
                    <label htmlFor={`revise-${change.branch}`} className="text-xs text-zinc-400">
                      {t('revise_label')}
                    </label>
                    <textarea
                      id={`revise-${change.branch}`}
                      name="request"
                      required
                      maxLength={REQUEST_MAX}
                      rows={2}
                      className="field-sizing-content min-h-16 w-full rounded-lg border border-white/10 bg-zinc-900 p-3 text-sm text-zinc-100"
                    />
                  </ActionForm>
                </details>
              )}

              {change.blockedFiles.length > 0 && (
                <p className="basis-full text-sm break-words text-red-400">
                  {t('blocked', { files: change.blockedFiles.join(', ') })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
};
