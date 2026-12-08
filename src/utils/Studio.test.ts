import { describe, expect, it } from 'vitest';
import { changeState, isAllowedPath, STUDIO_BRANCH } from './Studio';

const ready = {
  studioRun: 'success',
  hasPullRequest: true,
  mergeable: true,
  ci: 'success',
  vercel: 'success',
} as const;

describe('Studio', () => {
  describe('studio branch names', () => {
    it('matches a studio branch', () => {
      expect(STUDIO_BRANCH.test('studio/text-1765152000000')).toBeTruthy();
    });

    it('rejects other branches and odd names', () => {
      for (const branch of [
        'main',
        'studio/',
        'studio/a/b',
        'studio/Hero',
        'studio/a b',
        'xstudio/a',
      ]) {
        expect(STUDIO_BRANCH.test(branch)).toBeFalsy();
      }
    });
  });

  describe(isAllowedPath, () => {
    it('allows the marketing pages, components, styles, copy and photos', () => {
      for (const path of [
        'src/components/home/BudgetDial.tsx',
        'src/components/board/Scrawl.tsx',
        'src/app/[locale]/(marketing)/page.tsx',
        'src/app/[locale]/(marketing)/layout.tsx',
        'src/app/[locale]/(marketing)/about/page.tsx',
        'src/app/[locale]/(marketing)/picks/page.tsx',
        'src/components/site/PickCard.tsx',
        'src/templates/SiteTemplate.tsx',
        'src/styles/global.css',
        'src/locales/en.json',
        'src/locales/fr.json',
        'public/photos/dest/lisbon.webp',
        'tests/e2e/Sanity.check.e2e.ts',
      ]) {
        expect(isAllowedPath(path)).toBeTruthy();
      }
    });

    it('blocks booking, payment, config, workflow and studio code', () => {
      for (const path of [
        'src/components/site/PaymentForm.tsx',
        'src/app/[locale]/(marketing)/checkout/[reference]/page.tsx',
        'src/app/[locale]/(marketing)/picks/[slug]/page.tsx',
        '.github/workflows/studio.yml',
        'src/utils/Studio.ts',
        'package.json',
        'src/components/home/../../libs/Env.ts',
        'tests/e2e/Copy.ts',
        'public/legal/terms.html',
      ]) {
        expect(isAllowedPath(path)).toBeFalsy();
      }
    });

    it('blocks a photo folder file that is not an image', () => {
      expect(isAllowedPath('public/photos/dest/page.html')).toBeFalsy();
      expect(isAllowedPath('public/photos/dest/logo.svg')).toBeFalsy();
    });

    it('blocks odd path forms', () => {
      for (const path of [
        '/src/locales/en.json',
        './src/locales/en.json',
        'src//locales/en.json',
        String.raw`src\locales\en.json`,
        'src/components/home/',
      ]) {
        expect(isAllowedPath(path)).toBeFalsy();
      }
    });
  });

  describe(changeState, () => {
    it('reads a passing, mergeable change as ready', () => {
      expect(changeState(ready)).toBe('ready');
    });

    it('reads a change with no CI result yet as building', () => {
      expect(changeState({ ...ready, ci: 'none' })).toBe('building');
      expect(changeState({ ...ready, vercel: 'running' })).toBe('building');
      expect(changeState({ ...ready, mergeable: null })).toBe('building');
    });

    it('reads a change Claude has not finished as working', () => {
      expect(changeState({ ...ready, studioRun: 'none' })).toBe('working');
      expect(changeState({ ...ready, studioRun: 'running' })).toBe('working');
      expect(changeState({ ...ready, hasPullRequest: false })).toBe('working');
    });

    it('reads a conflicting change as out of date', () => {
      expect(changeState({ ...ready, mergeable: false })).toBe('out_of_date');
      expect(changeState({ ...ready, mergeable: false, ci: 'failure' })).toBe('out_of_date');
    });

    it('reads a failed run or check as failed', () => {
      expect(changeState({ ...ready, studioRun: 'failure' })).toBe('failed');
      expect(changeState({ ...ready, ci: 'failure' })).toBe('failed');
      expect(changeState({ ...ready, vercel: 'failure' })).toBe('failed');
    });

    it('reads a running studio run as working even when the old checks failed', () => {
      expect(changeState({ ...ready, studioRun: 'running', ci: 'failure' })).toBe('working');
    });
  });
});
