import { getFormatter, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { requireAdmin } from '@/libs/Admin';
import { setKillSwitch } from '@/libs/SpinTrip';
import type { getKillSwitch } from '@/libs/SpinTrip';

/**
 * Pauses or resumes SpinTrip bookings from the submitted form.
 * @param formData - Carries `paused`: "true" to pause, "false" to resume.
 */
const updateKillSwitch = async (formData: FormData) => {
  'use server';

  await requireAdmin();
  await setKillSwitch(formData.get('paused') === 'true');
  revalidatePath('/[locale]/dashboard', 'page');
};

export const KillSwitchPanel = async (props: {
  killSwitch: Awaited<ReturnType<typeof getKillSwitch>>;
  className?: string;
}) => {
  const t = await getTranslations('KillSwitchPanel');
  const format = await getFormatter();
  const { killSwitch } = props;

  return (
    <DashboardCard
      title={t('title')}
      className={`bg-[radial-gradient(circle,rgb(184_153_31/0.35)_1px,transparent_1.5px)] bg-size-[10px_10px] ${props.className ?? ''}`}
    >
      {killSwitch ? (
        <div className="flex flex-1 flex-col justify-end gap-3 pt-10">
          <div>
            <p
              className={`text-2xl font-light ${killSwitch.enabled ? 'text-red-400' : 'text-emerald-400'}`}
            >
              {killSwitch.enabled ? t('paused') : t('running')}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {t('updated_at', {
                date: format.dateTime(new Date(killSwitch.updated_at), {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })}
            </p>
          </div>

          <form action={updateKillSwitch}>
            <input type="hidden" name="paused" value={killSwitch.enabled ? 'false' : 'true'} />
            <button
              type="submit"
              className="rounded-full border border-white/10 bg-zinc-900 px-4 py-2 text-sm hover:bg-zinc-800"
            >
              {killSwitch.enabled ? t('resume_button') : t('pause_button')} ↗
            </button>
          </form>
        </div>
      ) : (
        <p className="mt-4 text-sm text-zinc-400">{t('missing')}</p>
      )}
    </DashboardCard>
  );
};
