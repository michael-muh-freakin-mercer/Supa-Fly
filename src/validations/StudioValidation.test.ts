import { describe, expect, it } from 'vitest';
import { readBranchForm, readCopyForm } from './StudioValidation';

/**
 * Builds the text editor's form as the browser posts it.
 * @param section - The section.
 * @param rows - Each message's key, original text and edited text.
 * @returns The form data.
 */
const copyForm = (section: string, rows: [string, string, string][]) => {
  const form = new FormData();
  form.set('section', section);

  for (const [key, before, after] of rows) {
    form.append('key', key);
    form.append('before', before);
    form.append('after', after);
  }

  return form;
};

describe('StudioValidation', () => {
  describe(readCopyForm, () => {
    it('keeps only the messages that changed', () => {
      expect(
        readCopyForm(
          copyForm('IndexPage', [
            ['hero_cta', 'Build my trip', 'Spin my trip'],
            ['hero_body', 'Same', 'Same'],
          ]),
        ),
      ).toStrictEqual({
        section: 'IndexPage',
        edits: [
          { section: 'IndexPage', key: 'hero_cta', before: 'Build my trip', after: 'Spin my trip' },
        ],
      });
    });

    it('reads line breaks the browser sent as CRLF as plain newlines', () => {
      expect(
        readCopyForm(copyForm('IndexPage', [['lead', 'One\r\nTwo', 'One\r\nTwo']]))?.edits,
      ).toStrictEqual([]);
    });

    it('rejects a form whose lists do not line up', () => {
      const form = copyForm('IndexPage', [['hero_cta', 'Build my trip', 'Spin my trip']]);
      form.append('after', 'Extra');

      expect(readCopyForm(form)).toBeNull();
    });

    it('rejects a form without a section', () => {
      expect(readCopyForm(copyForm('', [['hero_cta', 'a', 'b']]))).toBeNull();
    });
  });

  describe(readBranchForm, () => {
    it('reads a studio branch', () => {
      const form = new FormData();
      form.set('branch', 'studio/text-1765152000000');

      expect(readBranchForm(form)).toBe('studio/text-1765152000000');
    });

    it('rejects any other branch', () => {
      const form = new FormData();
      form.set('branch', 'main');

      expect(readBranchForm(form)).toBeNull();
    });
  });
});
