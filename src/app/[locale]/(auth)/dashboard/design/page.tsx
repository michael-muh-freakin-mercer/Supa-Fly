import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AutoRefresh } from '@/components/site/AutoRefresh';
import { ChangeList } from '@/components/studio/ChangeList';
import { CopyEditor } from '@/components/studio/CopyEditor';
import { RequestForm } from '@/components/studio/RequestForm';
import { requireAdmin } from '@/libs/Admin';
import { isStudioConnected, readDesignTab } from '@/libs/StudioGitHub';
import { EDITABLE_SECTIONS } from '@/utils/StudioCopy';

const REFRESH_MS = 15_000;

// A run takes a few seconds to show up after it starts, so the tab keeps refreshing this long after a send.
const JUST_SENT_MS = 120_000;

export default async function DesignPage(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    section?: string;
    error?: string;
    key?: string;
    notice?: string;
  }>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({ locale, namespace: 'StudioPage' });

  if (!isStudioConnected()) {
    return <p className="text-zinc-400">{t('not_connected')}</p>;
  }

  const params = await props.searchParams;
  const section =
    params.section && EDITABLE_SECTIONS.includes(params.section) ? params.section : 'IndexPage';
  const key = params.key ?? '';
  const errors: Record<string, string> = {
    invalid: t('error_invalid'),
    no_changes: t('error_no_changes'),
    stale: t('error_stale', { key }),
    empty: t('error_empty', { key }),
    placeholders: t('error_placeholders', { key }),
    unknown_key: t('error_unknown_key', { key }),
    github: t('error_github'),
    not_ready: t('error_not_ready'),
    blocked_files: t('error_blocked_files'),
    moved: t('error_moved'),
    request: t('error_request'),
  };
  const notices: Record<string, string> = {
    saved: t('notice_saved'),
    published: t('notice_published'),
    discarded: t('notice_discarded'),
    requested: t('notice_requested'),
    revised: t('notice_revised'),
  };
  const error = params.error ? errors[params.error] : undefined;
  const notice = params.notice ? notices[params.notice] : undefined;
  const justSent = params.notice === 'requested' || params.notice === 'revised';
  const tab = await readDesignTab(section);

  return (
    <div className="grid gap-3">
      {error && (
        <p role="alert" className="text-red-400">
          {error}
        </p>
      )}
      {notice && <p className="text-emerald-400">{notice}</p>}

      {tab.ok ? (
        <>
          {tab.changes.some(
            (change) => change.state === 'working' || change.state === 'building',
          ) ? (
            <AutoRefresh everyMs={REFRESH_MS} />
          ) : (
            justSent && <AutoRefresh everyMs={REFRESH_MS} forMs={JUST_SENT_MS} />
          )}
          <ChangeList changes={tab.changes} className="min-w-0" />
          <RequestForm className="min-w-0" />
          <CopyEditor key={section} section={section} copy={tab.copy} className="min-w-0" />
        </>
      ) : (
        <p role="alert" className="text-red-400">
          {t('github_error')}
        </p>
      )}
    </div>
  );
}
