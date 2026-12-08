// No imports: the studio workflow runs this file with plain `node` to check what Claude changed.

export type StudioState = 'working' | 'building' | 'ready' | 'failed' | 'out_of_date';

export type Progress = 'none' | 'running' | 'success' | 'failure';

/**
 * Names a branch the studio owns.
 */
export const STUDIO_BRANCH = /^studio\/[a-z0-9-]+$/u;

const ALLOWED_FILES = new Set([
  'src/app/[locale]/(marketing)/page.tsx',
  'src/app/[locale]/(marketing)/layout.tsx',
  'src/app/[locale]/(marketing)/about/page.tsx',
  'src/app/[locale]/(marketing)/picks/page.tsx',
  'src/components/site/SiteMenu.tsx',
  'src/components/site/Wordmark.tsx',
  'src/components/site/PickCard.tsx',
  'src/components/site/DepartureBoard.tsx',
  'src/components/site/CheckChip.tsx',
  'src/templates/SiteTemplate.tsx',
  'src/styles/global.css',
  'src/locales/en.json',
  'src/locales/fr.json',
]);

const ALLOWED_FOLDERS = ['src/components/home/', 'src/components/board/'];

const PHOTO = /^public\/photos\/.+\.(?:avif|jpe?g|png|webp)$/u;

const E2E_TEST = /^tests\/e2e\/[^/]+\.e2e\.ts$/u;

/**
 * Tells whether a studio change may touch a file: marketing pages and components, styles, copy, photos and e2e tests.
 * @param path - The file's path from the repository root.
 * @returns Whether the file is allowed.
 */
export const isAllowedPath = (path: string) => {
  const segments = path.split('/');

  if (
    path.includes('\\') ||
    segments.some((part) => part === '' || part === '.' || part === '..')
  ) {
    return false;
  }

  return (
    ALLOWED_FILES.has(path) ||
    ALLOWED_FOLDERS.some((folder) => path.startsWith(folder)) ||
    PHOTO.test(path) ||
    E2E_TEST.test(path)
  );
};

/**
 * Reads where a studio change stands from its run, pull request and checks.
 * @param change - What GitHub reports for the change.
 * @param change.studioRun - The latest studio workflow run.
 * @param change.hasPullRequest - Whether the change has an open pull request.
 * @param change.mergeable - Whether GitHub can merge it; null while GitHub is still working it out.
 * @param change.ci - The CI workflow for the pull request's head.
 * @param change.vercel - The Vercel preview for the pull request's head.
 * @returns The change's state.
 */
export const changeState = (change: {
  studioRun: Progress;
  hasPullRequest: boolean;
  mergeable: boolean | null;
  ci: Progress;
  vercel: Progress;
}): StudioState => {
  if (change.studioRun === 'running') {
    return 'working';
  }

  if (change.studioRun === 'failure') {
    return 'failed';
  }

  if (change.studioRun === 'none' || !change.hasPullRequest) {
    return 'working';
  }

  if (change.mergeable === false) {
    return 'out_of_date';
  }

  if (change.ci === 'failure' || change.vercel === 'failure') {
    return 'failed';
  }

  if (change.ci === 'success' && change.vercel === 'success' && change.mergeable === true) {
    return 'ready';
  }

  return 'building';
};

/**
 * Picks the buttons a change's row offers. Discard needs a pull request to close: a run that failed before opening
 * one has nothing to discard and drops off the list on its own. Revise waits until Claude and the checks are done.
 * @param change - The change.
 * @param change.state - Its state.
 * @param change.pullNumber - Its pull request, if it has one.
 * @param change.previewUrl - Its preview, once Vercel has one.
 * @param change.logUrl - The log of what failed.
 * @param change.blockedFiles - Files it changes that the studio may not.
 * @returns Which buttons to show.
 */
export const changeActions = (change: {
  state: StudioState;
  pullNumber: number | null;
  previewUrl: string | null;
  logUrl: string | null;
  blockedFiles: readonly string[];
}) => ({
  preview: change.previewUrl !== null,
  publish: change.state === 'ready' && change.blockedFiles.length === 0,
  discard: change.pullNumber !== null,
  log: change.state === 'failed' && change.logUrl !== null,
  revise: change.state === 'ready' || change.state === 'failed' || change.state === 'out_of_date',
});
