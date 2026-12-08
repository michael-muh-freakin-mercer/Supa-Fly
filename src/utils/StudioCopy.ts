import { isStructurallySame, parse } from '@formatjs/icu-messageformat-parser';

/**
 * The `en.json` sections the studio's text editor offers: the public site, without money and cancellation terms.
 */
export const EDITABLE_SECTIONS: readonly string[] = [
  'SiteTemplate',
  'IndexPage',
  'HomeBudget',
  'AboutPage',
  'PriceBlock',
  'FlightSummary',
  'PackageDetails',
  'PackagePage',
  'TravelerForm',
  'FinishHoldButton',
  'CheckoutPage',
  'TripPage',
  'YourTripsPage',
  'PickCard',
  'PicksPage',
  'PickPage',
  'PickPricingForm',
  'Questionnaire',
  'QuestionPage',
  'StartPage',
  'ProfilePage',
  'TripRequestPage',
  'TripRequestForm',
  'BuildPage',
  'BuildBoard',
  'BuiltTripCard',
  'WhyLine',
  'NothingFits',
];

type CopyEdit = { section: string; key: string; before: string; after: string };

type CopyEditResult =
  | { ok: true; messages: object }
  | { ok: false; reason: 'stale' | 'empty' | 'placeholders' | 'unknown_key'; key: string };

/**
 * Tells whether a value is a plain group of messages.
 * @param value - The value.
 * @returns Whether it is an object.
 */
const isGroup = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads a group's own entry, never an inherited one.
 * @param group - The group.
 * @param name - The entry's name.
 * @returns The entry, if the group has it.
 */
const ownEntry = (group: unknown, name: string) =>
  isGroup(group) && Object.hasOwn(group, name) ? group[name] : undefined;

/**
 * Lists every message in a section.
 * @param messages - The whole locale file.
 * @param section - The section's name.
 * @returns Each message's dot path and text.
 */
export const listCopy = (messages: object, section: string) => {
  const found: { key: string; value: string }[] = [];
  const walk = (group: unknown, prefix: string) => {
    if (!isGroup(group)) {
      return;
    }

    for (const [name, value] of Object.entries(group)) {
      const key = prefix ? `${prefix}.${name}` : name;

      if (typeof value === 'string') {
        found.push({ key, value });
      } else {
        walk(value, key);
      }
    }
  };

  walk(ownEntry(messages, section), '');

  return found;
};

/**
 * Tells whether new text keeps the old text's placeholders, plural arguments and tags.
 * @param before - The current text.
 * @param after - The new text.
 * @returns Whether both parse and match.
 */
const keepsPlaceholders = (before: string, after: string) => {
  try {
    return isStructurallySame(parse(before), parse(after)).success;
  } catch {
    return false;
  }
};

/**
 * Applies text edits to a copy of the locale file, refusing any edit that would break the site or overwrite newer text.
 * @param messages - The whole locale file, as on `main`.
 * @param edits - Each changed message, with the text it had when the form loaded.
 * @returns The edited copy, or the first edit's problem.
 */
export const applyCopyEdits = (messages: object, edits: CopyEdit[]): CopyEditResult => {
  const next = structuredClone(messages);

  for (const edit of edits) {
    const path = edit.key.split('.');
    const name = path.pop() ?? '';
    let group = EDITABLE_SECTIONS.includes(edit.section) ? ownEntry(next, edit.section) : undefined;

    for (const part of path) {
      group = ownEntry(group, part);
    }

    const current = ownEntry(group, name);

    if (!isGroup(group) || typeof current !== 'string') {
      return { ok: false, reason: 'unknown_key', key: edit.key };
    }

    if (current !== edit.before) {
      return { ok: false, reason: 'stale', key: edit.key };
    }

    if (edit.after.trim() === '') {
      return { ok: false, reason: 'empty', key: edit.key };
    }

    if (!keepsPlaceholders(current, edit.after)) {
      return { ok: false, reason: 'placeholders', key: edit.key };
    }

    group[name] = edit.after;
  }

  return { ok: true, messages: next };
};
