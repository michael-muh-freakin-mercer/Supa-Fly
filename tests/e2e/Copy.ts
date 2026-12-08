import { createTranslator } from 'next-intl';
import messages from '@/locales/en.json' with { type: 'json' };

/**
 * Formats English site copy as the app does, so tests follow text edits.
 */
export const t = createTranslator({ locale: 'en', messages });

/**
 * Escapes a string for use inside a regular expression.
 * @param text - The literal text.
 * @returns The escaped text.
 */
export const escapeRegExp = (text: string) =>
  text.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`);

/**
 * Matches copy shown across lines or elements, with whitespace matched loosely.
 * @param parts - The copy, in the order it appears.
 * @returns A case-insensitive matcher.
 */
export const loose = (...parts: string[]) =>
  new RegExp(
    parts
      .map((part) => escapeRegExp(part.trim()).replaceAll(/\s+/gu, String.raw`\s+`))
      .join(String.raw`\s*`),
    'iu',
  );
