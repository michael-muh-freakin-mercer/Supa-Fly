import { getTranslations } from 'next-intl/server';
import { saveCopyAction } from '@/actions/StudioActions';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { EDITABLE_SECTIONS } from '@/utils/StudioCopy';
import { ActionForm } from './ActionForm';

// Picks a section of the site's English copy and edits its messages. Each field posts the text it started from, so
// the server can refuse an edit when the live text changed in the meantime.
export const CopyEditor = async (props: {
  section: string;
  copy: { key: string; value: string }[];
  className?: string;
}) => {
  const t = await getTranslations('StudioPage');

  return (
    <DashboardCard title={t('edit_title')} className={props.className}>
      <form method="get" className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-1 basis-48 flex-col gap-1 text-sm text-zinc-400">
          {t('section_label')}
          <select
            name="section"
            defaultValue={props.section}
            className="min-h-10 rounded-lg border border-white/10 bg-zinc-900 px-3 text-zinc-100"
          >
            {EDITABLE_SECTIONS.map((section) => (
              <option key={section} value={section}>
                {section}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="min-h-10 rounded-full border border-white/10 bg-zinc-900 px-4 text-sm hover:bg-zinc-800"
        >
          {t('open_section')}
        </button>
      </form>

      <ActionForm
        action={saveCopyAction}
        label={t('save')}
        pendingLabel={t('saving')}
        tone="primary"
        className="mt-6 flex flex-col gap-4"
      >
        <input type="hidden" name="section" value={props.section} />
        {props.copy.map((message) => (
          <div key={message.key} className="flex flex-col gap-1">
            <label
              htmlFor={`copy-${message.key}`}
              className="font-mono text-xs break-all text-zinc-400"
            >
              {message.key}
            </label>
            <input type="hidden" name="key" value={message.key} />
            <input type="hidden" name="before" value={message.value} />
            <textarea
              id={`copy-${message.key}`}
              name="after"
              defaultValue={message.value}
              rows={2}
              className="field-sizing-content min-h-16 w-full rounded-lg border border-white/10 bg-zinc-900 p-3 text-sm text-zinc-100"
            />
          </div>
        ))}
        <p className="text-xs text-zinc-400">{t('public_note')}</p>
      </ActionForm>
    </DashboardCard>
  );
};
