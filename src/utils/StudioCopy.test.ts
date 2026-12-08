import { describe, expect, it } from 'vitest';
import en from '@/locales/en.json' with { type: 'json' };
import { applyCopyEdits, EDITABLE_SECTIONS, listCopy } from './StudioCopy';

const messages = {
  IndexPage: {
    hero_cta: 'Build my trip',
    price: 'From {price} all-in',
    lead: 'We book <b>everything</b>.',
    count: '{count, plural, one {One trip} other {# trips}}',
  },
  HomeBudget: { presets: { low: 'Cheap' } },
  CheckoutTerms: { refund: 'No refunds after {date}.' },
};

const edit = (key: string, before: string, after: string) => ({
  section: 'IndexPage',
  key,
  before,
  after,
});

describe('StudioCopy', () => {
  describe('editable sections', () => {
    it('lists the site namespaces from SiteTemplate to NothingFits without the terms', () => {
      const names = Object.keys(en);
      const site = names.slice(names.indexOf('SiteTemplate'), names.indexOf('NothingFits') + 1);

      expect(EDITABLE_SECTIONS).toStrictEqual(
        site.filter((name) => name !== 'CheckoutTerms' && name !== 'LegTermsList'),
      );
    });
  });

  describe(listCopy, () => {
    it('lists a section as dot paths', () => {
      expect(listCopy(messages, 'HomeBudget')).toStrictEqual([
        { key: 'presets.low', value: 'Cheap' },
      ]);
    });

    it('lists nothing for a section that does not exist', () => {
      expect(listCopy(messages, 'Nope')).toStrictEqual([]);
    });
  });

  describe(applyCopyEdits, () => {
    it('applies an edit without changing the original', () => {
      const result = applyCopyEdits(messages, [edit('hero_cta', 'Build my trip', 'Spin my trip')]);

      expect(result).toStrictEqual({
        ok: true,
        messages: { ...messages, IndexPage: { ...messages.IndexPage, hero_cta: 'Spin my trip' } },
      });
      expect(messages.IndexPage.hero_cta).toBe('Build my trip');
    });

    it('applies an edit to a nested key', () => {
      const result = applyCopyEdits(messages, [
        { section: 'HomeBudget', key: 'presets.low', before: 'Cheap', after: 'Thrifty' },
      ]);

      expect(result.ok && listCopy(result.messages, 'HomeBudget')).toStrictEqual([
        { key: 'presets.low', value: 'Thrifty' },
      ]);
    });

    it('accepts a reworded plural branch with the same arguments', () => {
      const result = applyCopyEdits(messages, [
        edit(
          'count',
          messages.IndexPage.count,
          '{count, plural, one {Just one trip} other {# trips to go}}',
        ),
      ]);

      expect(result.ok).toBeTruthy();
    });

    it('rejects an edit when the text changed since it loaded', () => {
      expect(
        applyCopyEdits(messages, [edit('hero_cta', 'Build a trip', 'Spin my trip')]),
      ).toStrictEqual({
        ok: false,
        reason: 'stale',
        key: 'hero_cta',
      });
    });

    it('rejects an empty value', () => {
      expect(applyCopyEdits(messages, [edit('hero_cta', 'Build my trip', '  ')])).toStrictEqual({
        ok: false,
        reason: 'empty',
        key: 'hero_cta',
      });
    });

    it('rejects a key that does not exist', () => {
      expect(applyCopyEdits(messages, [edit('nope', '', 'Hi')])).toStrictEqual({
        ok: false,
        reason: 'unknown_key',
        key: 'nope',
      });
    });

    it('rejects a key that names a group or an inherited property', () => {
      for (const key of ['presets', 'constructor', '__proto__.x']) {
        expect(
          applyCopyEdits(messages, [{ section: 'HomeBudget', key, before: '', after: 'Hi' }]),
        ).toStrictEqual({ ok: false, reason: 'unknown_key', key });
      }
    });

    it('rejects a key in a section that is not editable', () => {
      expect(
        applyCopyEdits(messages, [
          {
            section: 'CheckoutTerms',
            key: 'refund',
            before: messages.CheckoutTerms.refund,
            after: 'Refunds any time.',
          },
        ]),
      ).toStrictEqual({ ok: false, reason: 'unknown_key', key: 'refund' });
    });

    it('rejects an edit that drops a placeholder', () => {
      expect(
        applyCopyEdits(messages, [edit('price', messages.IndexPage.price, 'Cheap, all-in')]),
      ).toStrictEqual({ ok: false, reason: 'placeholders', key: 'price' });
    });

    it('rejects an edit that drops a tag', () => {
      expect(
        applyCopyEdits(messages, [edit('lead', messages.IndexPage.lead, 'We book everything.')]),
      ).toStrictEqual({ ok: false, reason: 'placeholders', key: 'lead' });
    });

    it('rejects an edit with an unbalanced brace', () => {
      expect(
        applyCopyEdits(messages, [edit('price', messages.IndexPage.price, 'From {price all-in')]),
      ).toStrictEqual({ ok: false, reason: 'placeholders', key: 'price' });
    });

    it('rejects an edit that renames a placeholder', () => {
      expect(
        applyCopyEdits(messages, [edit('price', messages.IndexPage.price, 'From {cost} all-in')]),
      ).toStrictEqual({ ok: false, reason: 'placeholders', key: 'price' });
    });
  });
});
