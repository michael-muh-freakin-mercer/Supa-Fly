/**
 * Where the public site's legal pages and support live. The legal pages are SpinTrip's own, at spintrip.fly.
 */
export const SITE_LINKS = {
  terms: 'https://spintrip.fly/terms',
  privacy: 'https://spintrip.fly/privacy',
  support: 'support@spintrip.fly',
};

/**
 * The public site's button styles: amber with board-colored text, condensed caps, at least 48px tall.
 */
export const BUTTON_CLASS =
  'inline-flex min-h-12 items-center justify-center rounded-md bg-spin px-6 font-display text-xl font-bold tracking-wide text-board uppercase hover:bg-spin-hot disabled:cursor-wait disabled:opacity-60';

/**
 * A quieter button: outlined, for the second choice on a screen.
 */
export const QUIET_BUTTON_CLASS =
  'inline-flex min-h-12 items-center justify-center rounded-md border border-rule px-5 font-display text-lg font-semibold tracking-wide text-paper uppercase hover:border-spin hover:text-spin';
