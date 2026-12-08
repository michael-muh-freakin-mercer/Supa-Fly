import * as z from 'zod';
import type { Progress, StudioState } from '@/utils/Studio';
import { changeState, isAllowedPath, STUDIO_BRANCH } from '@/utils/Studio';
import { listCopy } from '@/utils/StudioCopy';
import { Env } from './Env';
import { logger } from './Logger';

const OWNER = 'michael-muh-freakin-mercer';
const REPO = `${OWNER}/Supa-Fly`;
const API = `https://api.github.com/repos/${REPO}`;
const PER_PAGE = 100;
const COPY_FILE = 'src/locales/en.json';

// A run that failed before it opened a pull request stays listed this long, so its log can be read.
const FAILED_RUN_LISTED_MS = 24 * 60 * 60 * 1000;

// Vercel's comment carries its deployment data as base64 JSON on the first line.
const VERCEL_DATA = /^\[vc\]: #[^:\n]*:([\d+/=A-Za-z]+)/u;
const VERCEL_HOST = /^[\da-z-]+\.vercel\.app$/u;

export type StudioChange = {
  branch: string;
  title: string;
  kind: 'text' | 'request';
  state: StudioState;
  pullNumber: number | null;
  headSha: string | null;
  previewUrl: string | null;
  logUrl: string | null;
  blockedFiles: string[];
};

/**
 * A GitHub call that failed.
 */
class StudioGitHubError extends Error {
  readonly status: number;

  constructor(options: { status: number; endpoint: string }) {
    super(`GitHub ${options.endpoint}: ${options.status}`);
    this.name = 'StudioGitHubError';
    this.status = options.status;
  }
}

const pullSchema = z.object({
  number: z.number(),
  title: z.string(),
  head: z.object({
    ref: z.string(),
    sha: z.string(),
    repo: z.object({ full_name: z.string() }).nullable(),
  }),
  base: z.object({ ref: z.string() }),
});

const pullDetailSchema = pullSchema.extend({
  mergeable: z.boolean().nullable(),
  changed_files: z.number(),
});

const runSchema = z.object({
  display_title: z.string(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  html_url: z.string(),
  created_at: z.string(),
});

const runsSchema = z.object({ workflow_runs: z.array(runSchema) });

type Run = z.infer<typeof runSchema>;

const statusesSchema = z.array(z.object({ context: z.string(), state: z.string() }));

const commentsSchema = z.array(
  z.object({
    user: z.object({ login: z.string(), type: z.string() }).nullable(),
    body: z.string().optional(),
  }),
);

const vercelDataSchema = z.object({
  projects: z.array(z.object({ previewUrl: z.string() })).min(1),
});

const filesSchema = z.array(
  z.object({ filename: z.string(), previous_filename: z.string().optional() }),
);

const contentSchema = z.object({
  sha: z.string(),
  encoding: z.literal('base64'),
  content: z.string(),
});

const messagesSchema = z.record(z.string(), z.unknown());

/**
 * Tells whether the design tab has a GitHub token.
 * @returns Whether it can reach GitHub.
 */
export const isStudioConnected = () => Boolean(Env.STUDIO_GITHUB_TOKEN);

/**
 * Calls GitHub's REST API for this repository.
 * @param path - The path below the repository, with any query.
 * @param options - The method and JSON body.
 * @param options.method - The HTTP method; GET by default.
 * @param options.body - The JSON body.
 * @returns GitHub's response, whatever its status.
 */
const callGitHub = async (path: string, options?: { method?: string; body?: unknown }) =>
  await fetch(`${API}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${Env.STUDIO_GITHUB_TOKEN ?? ''}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options?.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: options?.body === undefined ? undefined : JSON.stringify(options.body),
    cache: 'no-store',
  });

/**
 * Throws unless a GitHub response succeeded.
 * @param response - The response.
 * @param endpoint - The method and path, for the error.
 * @returns The response.
 * @throws {StudioGitHubError} When the status is not 2xx.
 */
const ensureOk = (response: Response, endpoint: string) => {
  if (!response.ok) {
    throw new StudioGitHubError({ status: response.status, endpoint });
  }

  return response;
};

/**
 * Reads a GitHub resource and checks its shape.
 * @param path - The path below the repository.
 * @param schema - The expected shape.
 * @returns The parsed body.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
const readGitHub = async <T>(path: string, schema: z.ZodType<T>) => {
  const response = ensureOk(await callGitHub(path), `GET ${path}`);

  return schema.parse(await response.json());
};

/**
 * Throws unless the branch is one the studio owns.
 * @param branch - The branch name.
 * @throws {Error} When it is not a studio branch.
 */
const assertStudioBranch = (branch: string) => {
  if (!STUDIO_BRANCH.test(branch)) {
    throw new Error(`Not a studio branch: ${branch}`);
  }
};

/**
 * Reads how a workflow run is going.
 * @param run - The run, if there is one.
 * @returns Its progress.
 */
const runProgress = (run: Run | undefined): Progress => {
  if (!run) {
    return 'none';
  }

  if (run.status !== 'completed') {
    return 'running';
  }

  return run.conclusion === 'success' ? 'success' : 'failure';
};

/**
 * Reads the latest studio run of each branch. Runs are titled `studio <branch>`.
 * @returns Each branch's newest run.
 */
const readStudioRuns = async () => {
  const runs = await readGitHub(
    `/actions/workflows/studio.yml/runs?event=workflow_dispatch&per_page=${PER_PAGE}`,
    runsSchema,
  );
  const latest = new Map<string, Run>();

  for (const run of runs.workflow_runs) {
    const branch = run.display_title.replace(/^studio /u, '');

    if (
      run.display_title.startsWith('studio ') &&
      STUDIO_BRANCH.test(branch) &&
      !latest.has(branch)
    ) {
      latest.set(branch, run);
    }
  }

  return latest;
};

/**
 * Lists the open pull requests from studio branches of this repository, never a fork's.
 * @param branch - Only this branch's, if given.
 * @returns The pull requests.
 */
const readStudioPulls = async (branch?: string) => {
  const head = branch ? `&head=${OWNER}:${branch}` : '';
  const pulls = await readGitHub(
    `/pulls?state=open&base=main&per_page=${PER_PAGE}${head}`,
    z.array(pullSchema),
  );

  return pulls.filter(
    (pull) =>
      pull.head.repo?.full_name === REPO &&
      pull.base.ref === 'main' &&
      STUDIO_BRANCH.test(pull.head.ref) &&
      (branch === undefined || pull.head.ref === branch),
  );
};

/**
 * Reads the Vercel preview's state for a commit.
 * @param sha - The commit.
 * @returns The newest `Vercel` status, as progress.
 */
const readVercel = async (sha: string): Promise<Progress> => {
  const statuses = await readGitHub(
    `/commits/${sha}/statuses?per_page=${PER_PAGE}`,
    statusesSchema,
  );
  const state = statuses.find((status) => status.context === 'Vercel')?.state;

  if (state === undefined) {
    return 'none';
  }

  if (state === 'pending') {
    return 'running';
  }

  return state === 'success' ? 'success' : 'failure';
};

/**
 * Reads the preview address from a comment's Vercel data.
 * @param body - The comment.
 * @returns The address, if the comment has a valid one.
 */
const previewFromComment = (body: string) => {
  const encoded = VERCEL_DATA.exec(body)?.[1];

  if (!encoded) {
    return null;
  }

  let data: unknown;

  try {
    data = JSON.parse(Buffer.from(encoded, 'base64').toString('utf-8'));
  } catch {
    return null;
  }

  const host = vercelDataSchema.safeParse(data).data?.projects[0]?.previewUrl;

  return host && VERCEL_HOST.test(host) ? `https://${host}` : null;
};

/**
 * Finds a pull request's preview address in the Vercel bot's comment.
 * @param pullNumber - The pull request.
 * @returns The address, or null before Vercel has commented.
 */
const readPreviewUrl = async (pullNumber: number) => {
  const comments = await readGitHub(
    `/issues/${pullNumber}/comments?per_page=${PER_PAGE}`,
    commentsSchema,
  );
  const vercel = comments.findLast(
    (comment) => comment.user?.login === 'vercel[bot]' && comment.user.type === 'Bot',
  );

  return vercel?.body ? previewFromComment(vercel.body) : null;
};

/**
 * Lists every file a pull request changes, with the old path of each rename.
 * @param pullNumber - The pull request.
 * @returns The paths.
 */
const readChangedFiles = async (pullNumber: number) => {
  const paths: string[] = [];

  for (let page = 1; ; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- pages come one after another
    const files = await readGitHub(
      `/pulls/${pullNumber}/files?per_page=${PER_PAGE}&page=${page}`,
      filesSchema,
    );

    for (const file of files) {
      paths.push(file.filename, ...(file.previous_filename ? [file.previous_filename] : []));
    }

    if (files.length < PER_PAGE) {
      return { paths, count: (page - 1) * PER_PAGE + files.length };
    }
  }
};

/**
 * Reads everything the design tab shows for one pull request.
 * @param pull - The pull request.
 * @param studioRun - The branch's newest studio run.
 * @returns The change, and whether GitHub listed all its files.
 */
const readPullChange = async (pull: z.infer<typeof pullSchema>, studioRun: Run | undefined) => {
  const { sha } = pull.head;
  const [detail, ciRuns, vercel, previewUrl, files] = await Promise.all([
    readGitHub(`/pulls/${pull.number}`, pullDetailSchema),
    readGitHub(`/actions/workflows/CI.yml/runs?head_sha=${sha}&per_page=${PER_PAGE}`, runsSchema),
    readVercel(sha),
    readPreviewUrl(pull.number),
    readChangedFiles(pull.number),
  ]);
  const [ciRun] = ciRuns.workflow_runs;
  const studioProgress = runProgress(studioRun);
  const ci = runProgress(ciRun);
  const failedRun = [
    studioProgress === 'failure' ? studioRun : undefined,
    ci === 'failure' ? ciRun : undefined,
  ];
  const change: StudioChange = {
    branch: pull.head.ref,
    title: pull.title,
    kind: pull.head.ref.startsWith('studio/text-') ? 'text' : 'request',
    state: changeState({
      studioRun: studioProgress,
      hasPullRequest: true,
      mergeable: detail.mergeable,
      ci,
      vercel,
    }),
    pullNumber: pull.number,
    headSha: sha,
    previewUrl,
    logUrl: failedRun.find((run) => run !== undefined)?.html_url ?? null,
    blockedFiles: [...new Set(files.paths.filter((path) => !isAllowedPath(path)))],
  };

  return { change, allFilesListed: files.count >= detail.changed_files };
};

/**
 * Describes a studio run that has no pull request yet.
 * @param branch - The run's branch.
 * @param run - The run.
 * @returns The change.
 */
const runOnlyChange = (branch: string, run: Run): StudioChange => {
  const studioRun = runProgress(run);

  return {
    branch,
    title: branch,
    kind: branch.startsWith('studio/text-') ? 'text' : 'request',
    state: changeState({
      studioRun,
      hasPullRequest: false,
      mergeable: null,
      ci: 'none',
      vercel: 'none',
    }),
    pullNumber: null,
    headSha: null,
    previewUrl: null,
    logUrl: studioRun === 'failure' ? run.html_url : null,
    blockedFiles: [],
  };
};

/**
 * Lists the open studio changes: open pull requests from studio branches, and runs that have not opened one yet.
 * @returns The changes, newest pull requests first.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
export const listChanges = async () => {
  const [pulls, runs] = await Promise.all([readStudioPulls(), readStudioRuns()]);
  const withPulls = await Promise.all(
    pulls.map(async (pull) => {
      const read = await readPullChange(pull, runs.get(pull.head.ref));

      return read.change;
    }),
  );
  const pulled = new Set(pulls.map((pull) => pull.head.ref));
  const withoutPulls = [...runs]
    .filter(([branch, run]) => {
      const progress = runProgress(run);
      const recent = Date.now() - Date.parse(run.created_at) < FAILED_RUN_LISTED_MS;

      return !pulled.has(branch) && (progress === 'running' || (progress === 'failure' && recent));
    })
    .map(([branch, run]) => runOnlyChange(branch, run));

  return [...withoutPulls, ...withPulls];
};

/**
 * Reads `en.json` on `main`.
 * @returns The messages, and the file's blob sha to commit against.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
export const readMessages = async () => {
  const file = await readGitHub(`/contents/${COPY_FILE}?ref=main`, contentSchema);
  const text = Buffer.from(file.content, 'base64').toString('utf-8');

  return { messages: messagesSchema.parse(JSON.parse(text)), sha: file.sha };
};

/**
 * Deletes a studio branch; a branch already gone is fine.
 * @param branch - The branch.
 * @throws {StudioGitHubError} When GitHub refuses for another reason.
 */
const deleteBranch = async (branch: string) => {
  const endpoint = `/git/refs/heads/${branch}`;
  const response = await callGitHub(endpoint, { method: 'DELETE' });

  if (response.status !== 404 && response.status !== 422) {
    ensureOk(response, `DELETE ${endpoint}`);
  }
};

/**
 * Opens a text change: a branch from `main`, one commit of `en.json` and a pull request.
 * @param options - The change.
 * @param options.branch - The new studio branch.
 * @param options.title - The pull request's title.
 * @param options.messages - The whole edited `en.json`.
 * @param options.sha - The blob sha of the `en.json` the edits were made against.
 * @returns Whether it opened, or that `en.json` changed on `main` since it was read.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
export const createTextChange = async (options: {
  branch: string;
  title: string;
  messages: object;
  sha: string;
}): Promise<{ ok: true } | { ok: false; reason: 'stale' }> => {
  assertStudioBranch(options.branch);
  const main = await readGitHub(
    '/git/ref/heads/main',
    z.object({ object: z.object({ sha: z.string() }) }),
  );

  ensureOk(
    await callGitHub('/git/refs', {
      method: 'POST',
      body: { ref: `refs/heads/${options.branch}`, sha: main.object.sha },
    }),
    'POST /git/refs',
  );

  const text = `${JSON.stringify(options.messages, null, 2)}\n`;
  const commit = await callGitHub(`/contents/${COPY_FILE}`, {
    method: 'PUT',
    body: {
      message: 'fix: update site copy from the studio',
      content: Buffer.from(text, 'utf-8').toString('base64'),
      sha: options.sha,
      branch: options.branch,
    },
  });

  if (commit.status === 409) {
    await deleteBranch(options.branch);

    return { ok: false, reason: 'stale' };
  }

  ensureOk(commit, `PUT /contents/${COPY_FILE}`);
  ensureOk(
    await callGitHub('/pulls', {
      method: 'POST',
      body: {
        title: options.title,
        head: options.branch,
        base: 'main',
        body: 'Made in the design tab of the dashboard. Publish or discard it there.',
      },
    }),
    'POST /pulls',
  );

  return { ok: true };
};

/**
 * Starts the studio workflow, which runs Claude on a branch.
 * @param options - The run.
 * @param options.branch - The studio branch to work on; created if missing.
 * @param options.mode - `translate` updates French; `request` makes the requested change.
 * @param options.request - What the admin asked for; empty for `translate`.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
export const startStudioRun = async (options: {
  branch: string;
  mode: 'translate' | 'request';
  request: string;
}) => {
  assertStudioBranch(options.branch);
  const endpoint = '/actions/workflows/studio.yml/dispatches';

  ensureOk(
    await callGitHub(endpoint, {
      method: 'POST',
      body: {
        ref: 'main',
        inputs: { branch: options.branch, mode: options.mode, request: options.request },
      },
    }),
    `POST ${endpoint}`,
  );
};

/**
 * Publishes a change: re-checks it is ready and touches only allowed files, then squash-merges the head it checked.
 * @param branch - The change's branch.
 * @returns Whether it merged, or why not.
 * @throws {StudioGitHubError} When GitHub refuses for an unexpected reason.
 */
export const publishChange = async (
  branch: string,
): Promise<{ ok: true } | { ok: false; reason: 'not_ready' | 'blocked_files' | 'moved' }> => {
  assertStudioBranch(branch);
  const [[pull], runs] = await Promise.all([readStudioPulls(branch), readStudioRuns()]);

  if (!pull) {
    return { ok: false, reason: 'not_ready' };
  }

  const { change, allFilesListed } = await readPullChange(pull, runs.get(branch));

  if (change.state !== 'ready') {
    return { ok: false, reason: 'not_ready' };
  }

  if (!allFilesListed || change.blockedFiles.length > 0) {
    return { ok: false, reason: 'blocked_files' };
  }

  const endpoint = `/pulls/${pull.number}/merge`;
  const merge = await callGitHub(endpoint, {
    method: 'PUT',
    body: {
      merge_method: 'squash',
      sha: change.headSha,
      commit_title: `feat: apply a studio change (#${pull.number})`,
    },
  });

  if (merge.status === 409) {
    return { ok: false, reason: 'moved' };
  }

  if (merge.status === 405) {
    return { ok: false, reason: 'not_ready' };
  }

  ensureOk(merge, `PUT ${endpoint}`);
  await deleteBranch(branch);

  return { ok: true };
};

/**
 * Discards a change: closes its pull request and deletes its branch. The live site is untouched.
 * @param branch - The change's branch.
 * @throws {StudioGitHubError} When GitHub refuses.
 */
export const discardChange = async (branch: string) => {
  assertStudioBranch(branch);

  const pulls = await readStudioPulls(branch);

  await Promise.all(
    pulls.map(async (pull) => {
      const endpoint = `/pulls/${pull.number}`;

      ensureOk(
        await callGitHub(endpoint, { method: 'PATCH', body: { state: 'closed' } }),
        `PATCH ${endpoint}`,
      );
    }),
  );

  await deleteBranch(branch);
};

/**
 * Reads what the design tab shows: the open changes, and one section's text as it is on `main`.
 * @param section - The section the text editor shows.
 * @returns Both, or an error result when GitHub can't be read.
 */
export const readDesignTab = async (section: string) => {
  try {
    const [changes, main] = await Promise.all([listChanges(), readMessages()]);

    return { ok: true as const, changes, copy: listCopy(main.messages, section) };
  } catch (error) {
    logger.error('The design tab could not read GitHub', { error: String(error) });

    return { ok: false as const };
  }
};
