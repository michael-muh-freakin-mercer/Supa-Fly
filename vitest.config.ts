import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { loadEnv } from 'vite';
import type { TestProjectInlineConfiguration } from 'vitest/config';
import { defineConfig } from 'vitest/config';

// Tests against the real Nuitee Connect sandbox run only on request: `test:sandbox` searches and prebooks, for
// the account card and the Payment SDK; `test:sandbox:book` also books and cancels (on the sandbox's test cards, so
// nothing is charged).
const sandbox = process.env.VITEST_SANDBOX;
const sandboxTests = [
  ...(sandbox ? ['tests/sandbox/NuiteeSearch.test.ts', 'tests/sandbox/SitePayment.test.ts'] : []),
  ...(sandbox === 'book'
    ? [
        'tests/sandbox/NuiteeBooking.test.ts',
        'tests/sandbox/TripBooking.test.ts',
        'tests/sandbox/SitePaymentBooking.test.ts',
        'tests/sandbox/SiteFlightFailure.test.ts',
      ]
    : []),
];
const sandboxProjects: TestProjectInlineConfiguration[] =
  sandboxTests.length > 0
    ? [
        {
          extends: true,
          test: {
            name: 'sandbox',
            include: sandboxTests,
            environment: 'node',
            testTimeout: 180_000,
            // One file at a time: the sandbox gives a hotel search 12 s, and two files searching at once can leave
            // a broad search with no rooms.
            fileParallelism: false,
          },
        },
      ]
    : [];

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    coverage: {
      include: ['src/**/*'],
      exclude: ['src/**/*.stories.{js,jsx,ts,tsx}'],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.{js,ts}'],
          exclude: ['src/hooks/**/*.test.ts'],
          environment: 'node',
        },
      },
      ...sandboxProjects,
      {
        extends: true,
        test: {
          name: 'ui',
          include: ['**/*.test.tsx', 'src/hooks/**/*.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            screenshotDirectory: 'vitest-test-results',
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    reporters: [
      'default',
      // conditional reporter
      process.env.CI ? 'github-actions' : {},
    ],
    env: loadEnv('', process.cwd(), ''), // Expose .env variables to Node.js
  },
  define: {
    'process.env': JSON.stringify(loadEnv('', process.cwd(), 'NEXT_PUBLIC_')), // Expose .env variables to browser
  },
});
