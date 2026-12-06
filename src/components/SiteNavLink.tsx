'use client';

import { Link, usePathname } from '@/libs/I18nNavigation';

// A nav link that marks itself as the current page for screen readers and lights up amber.
export const SiteNavLink = (props: {
  href: string;
  children: React.ReactNode;
  onNavigate?: () => void;
}) => {
  const pathname = usePathname();
  const isCurrent = pathname === props.href || pathname.startsWith(`${props.href}/`);

  return (
    <Link
      href={props.href}
      aria-current={isCurrent ? 'page' : undefined}
      onClick={props.onNavigate}
      className={`flex min-h-12 items-center px-3 hover:text-spin ${isCurrent ? 'text-spin' : ''}`}
    >
      {props.children}
    </Link>
  );
};
