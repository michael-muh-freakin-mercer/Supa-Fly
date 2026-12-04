import { useTranslations } from 'next-intl';
import { Barlow, Barlow_Condensed, Overpass_Mono, Sedgwick_Ave } from 'next/font/google';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { SiteNavLink } from '@/components/SiteNavLink';
import { Link } from '@/libs/I18nNavigation';
import { SITE_LINKS } from '@/utils/SiteConfig';

const display = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-barlow-condensed',
});
const body = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
});
const data = Overpass_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-overpass-mono',
});
const scrawl = Sedgwick_Ave({ subsets: ['latin'], weight: '400', variable: '--font-sedgwick-ave' });

// SpinTrip's look for every public page: the board, the nav, and the footer with the legal links and support.
export const SiteTemplate = (props: { buildHref: string; children: React.ReactNode }) => {
  const t = useTranslations('SiteTemplate');

  return (
    <div
      className={`${display.variable} ${body.variable} ${data.variable} ${scrawl.variable} flex min-h-screen flex-col bg-board font-body text-paper antialiased`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-spin focus:px-4 focus:py-3 focus:text-board"
      >
        {t('skip_link')}
      </a>
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4">
          <Link
            href="/"
            className="flex min-h-12 items-center font-display text-3xl font-bold tracking-wide uppercase"
          >
            {t('wordmark')}
          </Link>
          <nav aria-label={t('nav_label')} className="-mx-3 w-full sm:mx-0 sm:w-auto">
            <ul className="flex flex-wrap font-display text-lg font-semibold tracking-wide uppercase">
              <li>
                <SiteNavLink href={props.buildHref}>{t('nav_build')}</SiteNavLink>
              </li>
              <li>
                <SiteNavLink href="/picks">{t('nav_picks')}</SiteNavLink>
              </li>
              <li>
                <SiteNavLink href="/spin">{t('nav_spin')}</SiteNavLink>
              </li>
              <li>
                <SiteNavLink href="/trips">{t('nav_trips')}</SiteNavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {props.children}
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-dim">
          <Link href="/about" className="inline-flex min-h-11 items-center hover:text-paper">
            {t('about_link')}
          </Link>
          <Link href="/profile" className="inline-flex min-h-11 items-center hover:text-paper">
            {t('profile_link')}
          </Link>
          <a href={SITE_LINKS.terms} className="inline-flex min-h-11 items-center hover:text-paper">
            {t('terms_link')}
          </a>
          <a
            href={SITE_LINKS.privacy}
            className="inline-flex min-h-11 items-center hover:text-paper"
          >
            {t('privacy_link')}
          </a>
          <a
            href={`mailto:${SITE_LINKS.support}`}
            className="inline-flex min-h-11 items-center hover:text-paper"
          >
            {SITE_LINKS.support}
          </a>
          <LocaleSwitcher className="min-h-11 rounded border border-rule bg-panel px-2 text-paper" />
          <span className="w-full sm:ml-auto sm:w-auto">
            {t('footer_text', { year: new Date().getFullYear() })}
          </span>
        </div>
      </footer>
    </div>
  );
};
