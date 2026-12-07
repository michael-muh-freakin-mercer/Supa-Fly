import { useTranslations } from 'next-intl';
import { AppConfig } from '@/utils/AppConfig';

export const BaseTemplate = (props: {
  leftNav: React.ReactNode;
  rightNav?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const t = useTranslations('BaseTemplate');

  return (
    <div className="min-h-screen w-full bg-[#050506] px-3 py-3 text-zinc-200 antialiased">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-3xl border border-white/5 bg-[#121214] px-5 py-2 text-sm">
          <h1 className="text-lg text-white">{AppConfig.name}</h1>

          <nav aria-label={t('main_navigation_label')}>
            <ul className="flex flex-wrap items-center gap-1">{props.leftNav}</ul>
          </nav>

          <nav className="ml-auto">
            <ul className="flex flex-wrap items-center gap-4 text-zinc-400">{props.rightNav}</ul>
          </nav>
        </header>

        {/* White cards on other dashboard pages keep dark text. */}
        <main className="py-3 [&_.bg-white]:text-slate-700">{props.children}</main>

        <footer className="py-6 text-center text-xs text-zinc-500">
          {t('footer_text', {
            year: new Date().getFullYear(),
            name: AppConfig.name,
          })}
        </footer>
      </div>
    </div>
  );
};
