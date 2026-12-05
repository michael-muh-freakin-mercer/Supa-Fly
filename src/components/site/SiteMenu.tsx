'use client';

import { SiteNavLink } from '@/components/SiteNavLink';

const MENU_ID = 'site-menu';

// The site's navigation in one dropdown. A native popover: Escape and a click outside close it, and a link closes it
// on the way to its page.
export const SiteMenu = (props: {
  label: string;
  button: string;
  links: { href: string; text: string }[];
}) => (
  <nav aria-label={props.label}>
    <button
      type="button"
      popoverTarget={MENU_ID}
      className="site-menu-button flex min-h-12 items-center gap-2 px-3 font-display text-lg font-semibold tracking-wide uppercase hover:text-spin"
    >
      {props.button}
      <svg
        aria-hidden="true"
        viewBox="0 0 12 8"
        className="size-3 fill-none stroke-current stroke-2"
      >
        <path d="M1 1.5 6 6.5 11 1.5" />
      </svg>
    </button>
    <ul
      id={MENU_ID}
      popover="auto"
      className="site-menu min-w-56 rounded border border-rule bg-panel py-1.5 font-display text-lg font-semibold tracking-wide text-paper uppercase shadow-[0_18px_40px_-8px_rgb(0_0_0/0.7)]"
    >
      {props.links.map((link) => (
        <li key={link.href}>
          <SiteNavLink
            href={link.href}
            onNavigate={() => document.querySelector<HTMLElement>(`#${MENU_ID}`)?.hidePopover()}
          >
            {link.text}
          </SiteNavLink>
        </li>
      ))}
    </ul>
  </nav>
);
