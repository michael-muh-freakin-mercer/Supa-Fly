import { describe, expect, it } from 'vitest';
import { readBranchForm, readCopyForm, readRequestForm, readReviseForm } from './StudioValidation';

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

/**
 * Builds the request form.
 * @param request - What the admin typed.
 * @returns The form data.
 */
const requestForm = (request: string) => {
  const form = new FormData();
  form.set('request', request);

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

  describe(readRequestForm, () => {
    it('reads a request with plain newlines', () => {
      expect(readRequestForm(requestForm('Make the hero bigger.\r\nKeep the colors.'))).toBe(
        'Make the hero bigger.\nKeep the colors.',
      );
    });

    it('accepts a request of 2000 characters', () => {
      expect(readRequestForm(requestForm('a'.repeat(2000)))).toHaveLength(2000);
    });

    it('rejects an empty request', () => {
      expect(readRequestForm(requestForm(''))).toBeNull();
      expect(readRequestForm(requestForm('   \n '))).toBeNull();
    });

    it('rejects a request of 2001 characters', () => {
      expect(readRequestForm(requestForm('a'.repeat(2001)))).toBeNull();
    });
  });

  describe(readReviseForm, () => {
    it('reads the branch and the follow-up', () => {
      const form = new FormData();
      form.set('branch', 'studio/request-1765152000000');
      form.set('request', 'Smaller, please.');

      expect(readReviseForm(form)).toStrictEqual({
        branch: 'studio/request-1765152000000',
        request: 'Smaller, please.',
      });
    });

    it('rejects a follow-up for a branch the studio does not own', () => {
      const form = new FormData();
      form.set('branch', 'main');
      form.set('request', 'Smaller, please.');

      expect(readReviseForm(form)).toBeNull();
    });
  });
});
