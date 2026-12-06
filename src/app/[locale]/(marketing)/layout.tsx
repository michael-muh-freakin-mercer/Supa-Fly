import { setRequestLocale } from 'next-intl/server';
import { SiteTemplate } from '@/templates/SiteTemplate';

export default async function Layout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  return <SiteTemplate buildHref="/start">{props.children}</SiteTemplate>;
}
