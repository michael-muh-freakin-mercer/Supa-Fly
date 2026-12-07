'use client';

import { Link, usePathname } from '@/libs/I18nNavigation';

// A pill in the top bar, filled when its page is open. The overview matches only itself.
export const DashboardNavLink = (props: { href: string; children: React.ReactNode }) => {
  const pathname = usePathname();
  const isCurrent =
    pathname === props.href ||
    (props.href !== '/dashboard' && pathname.startsWith(`${props.href}/`));

  return (
    <Link
      href={props.href}
      aria-current={isCurrent ? 'page' : undefined}
      className={`flex min-h-10 items-center rounded-full px-5 hover:text-white ${isCurrent ? 'bg-white/10 text-white' : 'text-zinc-400'}`}
    >
      {props.children}
    </Link>
  );
};
