import { useTranslations } from 'next-intl';
import { AppConfig } from '@/utils/AppConfig';

export const BaseTemplate = (props: {
  leftNav: React.ReactNode;
  rightNav?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const t = useTranslations('BaseTemplate');

  return (
    <div className="min-h-screen w-full bg-slate-50 px-4 text-slate-700 antialiased">
      <div className="mx-auto max-w-4xl">
        <header className="border-b border-slate-200">
          <div className="pt-16 pb-8">
            <h1 className="text-4xl font-extrabold tracking-tight text-indigo-600">
              {AppConfig.name}
            </h1>
            <h2 className="mt-2 text-lg text-slate-500">{t('description')}</h2>
          </div>

          <div className="flex justify-between pb-4">
            <nav aria-label={t('main_navigation_label')}>
              <ul className="flex flex-wrap gap-x-6 text-lg font-medium [&_a]:hover:text-indigo-600">
                {props.leftNav}
              </ul>
            </nav>

            <nav>
              <ul className="flex flex-wrap gap-x-6 text-lg font-medium [&_a]:hover:text-indigo-600">
                {props.rightNav}
              </ul>
            </nav>
          </div>
        </header>

        <main className="py-8">{props.children}</main>

        <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
          {t('footer_text', {
            year: new Date().getFullYear(),
            name: AppConfig.name,
          })}
        </footer>
      </div>
    </div>
  );
};
