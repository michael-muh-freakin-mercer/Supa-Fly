import { SignOutButton } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Sora } from 'next/font/google';
import { DashboardNavLink } from '@/components/dashboard/DashboardNavLink';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { BaseTemplate } from '@/templates/BaseTemplate';

const sora = Sora({ subsets: ['latin'] });

type DashboardLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: DashboardLayoutProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({
    locale,
    namespace: 'DashboardLayout',
  });

  return {
    title: t('meta_title'),
    description: t('meta_description'),
  };
}

export default async function DashboardLayout(props: DashboardLayoutProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations({
    locale,
    namespace: 'DashboardLayout',
  });

  return (
    <div className={sora.className}>
      <BaseTemplate
        leftNav={
          <>
            <li>
              <DashboardNavLink href="/dashboard">{t('dashboard_link')}</DashboardNavLink>
            </li>
            <li>
              <DashboardNavLink href="/dashboard/suppliers">{t('suppliers_link')}</DashboardNavLink>
            </li>
            <li>
              <DashboardNavLink href="/dashboard/bookings">{t('bookings_link')}</DashboardNavLink>
            </li>
            <li>
              <DashboardNavLink href="/dashboard/design">{t('design_link')}</DashboardNavLink>
            </li>
            <li>
              <DashboardNavLink href="/dashboard/user-profile">
                {t('user_profile_link')}
              </DashboardNavLink>
            </li>
          </>
        }
        rightNav={
          <>
            <li>
              <SignOutButton>
                <button className="hover:text-white" type="button">
                  {t('sign_out')}
                </button>
              </SignOutButton>
            </li>

            <li>
              <LocaleSwitcher className="rounded-full border border-white/10 bg-[#121214] px-2 py-1" />
            </li>
          </>
        }
      >
        {props.children}
      </BaseTemplate>
    </div>
  );
}
