import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  // The studio workflow runs a copy of this script from outside the checkout.
  entry: ['scripts/CheckStudioPaths.ts'],
  // Files to exclude from Knip analysis
  ignore: ['src/libs/I18n.ts', 'src/types/I18n.ts', 'public/legal/**'],
  // Dependencies to ignore during analysis
  ignoreDependencies: ['@clerk/shared'],
  // Include custom Playwright test file suffixes
  playwright: {
    entry: ['tests/**/*.@(integ|e2e).ts'],
  },
  compilers: {
    css: (text: string) => [...text.matchAll(/(?<=@)import[^;]+/gu)].join('\n'),
  },
  treatConfigHintsAsErrors: true,
};

export default config;
