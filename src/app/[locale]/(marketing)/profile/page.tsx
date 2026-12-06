import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { deleteProfileAction } from '@/actions/ProfileActions';
import { ProfileAnswerList } from '@/components/site/ProfileAnswerList';
import { Link } from '@/libs/I18nNavigation';
import { readProfileId } from '@/libs/SiteCookies';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { BUTTON_CLASS } from '@/utils/SiteConfig';

type ProfilePageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ deleted?: string }>;
};

export async function generateMetadata(props: ProfilePageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'ProfilePage' });

  return { title: t('meta_title'), robots: { index: false } };
}

export default async function ProfilePage(props: ProfilePageProps) {
  const { locale } = await props.params;
  const query = await props.searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'ProfilePage' });
  const answers = await getProfileAnswers(readProfileId(await cookies()));

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-5xl font-bold uppercase sm:text-7xl">{t('title')}</h1>
      {answers ? (
        <>
          <p className="text-lg">{t('intro')}</p>
          <ProfileAnswerList answers={answers} />
          <section aria-labelledby="delete-title" className="space-y-3 pt-6">
            <h2 id="delete-title" className="font-display text-2xl font-bold uppercase">
              {t('delete_title')}
            </h2>
            <p className="text-dim">{t('delete_body')}</p>
            <form action={deleteProfileAction}>
              <button type="submit" className={BUTTON_CLASS}>
                {t('delete_cta')}
              </button>
            </form>
          </section>
        </>
      ) : (
        <div className="space-y-4">
          <p className="text-lg">{query.deleted ? t('deleted') : t('empty')}</p>
          <Link href="/start" className={BUTTON_CLASS}>
            {t('start_cta')}
          </Link>
        </div>
      )}
    </div>
  );
}
