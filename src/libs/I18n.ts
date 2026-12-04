import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from './I18nRouting';

// Messages live in src/locales: en.json is the source, and every other locale is translated in the repo.
// `npm run check:i18n` checks that every locale has the same keys as en.json.

export default getRequestConfig(async ({ requestLocale }) => {
  // Typically corresponds to the `[locale]` segment
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    // oxlint-disable-next-line unicorn/no-await-expression-member
    messages: (await import(`../locales/${locale}.json`)).default,
  };
});
