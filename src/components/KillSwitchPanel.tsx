import { getFormatter, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/libs/Admin';
import { getKillSwitch, setKillSwitch } from '@/libs/SpinTrip';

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

export const KillSwitchPanel = async () => {
  const t = await getTranslations('KillSwitchPanel');
  const format = await getFormatter();
  const killSwitch = await getKillSwitch();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-xl font-bold text-slate-900">{t('title')}</h3>

      {killSwitch ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p
              className={`text-lg font-semibold ${killSwitch.enabled ? 'text-red-600' : 'text-emerald-600'}`}
            >
              {killSwitch.enabled ? t('paused') : t('running')}
            </p>
            <p className="text-sm text-slate-500">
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
              className={`rounded-lg px-4 py-2 font-semibold text-white ${killSwitch.enabled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}
            >
              {killSwitch.enabled ? t('resume_button') : t('pause_button')}
            </button>
          </form>
        </div>
      ) : (
        <p className="mt-4 text-slate-500">{t('missing')}</p>
      )}
    </section>
  );
};
