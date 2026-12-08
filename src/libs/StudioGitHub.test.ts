import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTextChange,
  discardChange,
  isStudioConnected,
  listChanges,
  publishChange,
  readDesignTab,
  readMessages,
  startStudioRun,
} from './StudioGitHub';

// The client reads its token from Env when the module loads.
vi.hoisted(() => {
  process.env.STUDIO_GITHUB_TOKEN = 'github_pat_test';
});

const REPO = 'michael-muh-freakin-mercer/Supa-Fly';
const BRANCH = 'studio/text-1765152000000';
const SHA = 'a'.repeat(40);

type Answer = { status?: number; body?: unknown };
type Call = { endpoint: string; body: unknown };

/**
 * Replaces `fetch` with GitHub's answers, keyed by method and path below the repository.
 * @param answers - Each endpoint's answer.
 * @returns The calls made, in order.
 */
const stubGitHub = (answers: Record<string, Answer>) => {
  const calls: Call[] = [];

  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname.replace(`/repos/${REPO}`, '');
    const endpoint = `${init?.method ?? 'GET'} ${decodeURIComponent(path)}`;
    calls.push({
      endpoint,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const answer = answers[endpoint] ?? { status: 404, body: { message: 'Not Found' } };

    const status = answer.status ?? 200;

    return await Promise.resolve(
      new Response(status === 204 ? null : JSON.stringify(answer.body ?? {}), { status }),
    );
  });

  return calls;
};

const pull = (options?: { repo?: string; ref?: string }) => ({
  number: 7,
  title: 'Home page',
  head: { ref: options?.ref ?? BRANCH, sha: SHA, repo: { full_name: options?.repo ?? REPO } },
  base: { ref: 'main' },
});

const run = (options: { status: string; conclusion: string | null; title?: string }) => ({
  id: 1,
  display_title: options.title ?? `studio ${BRANCH}`,
  status: options.status,
  conclusion: options.conclusion,
  html_url: 'https://github.com/run/1',
  created_at: new Date().toISOString(),
});

const vercelComment = {
  user: { login: 'vercel[bot]', type: 'Bot' },
  body: `[vc]: #abc:${btoa(JSON.stringify({ projects: [{ previewUrl: 'supa-fly-git-studio-text-1-m-e413.vercel.app' }] }))}\nThe latest updates`,
};

/**
 * Answers for one open studio change whose run, CI and preview all passed.
 * @param overrides - Answers to replace.
 * @returns The answers.
 */
const readyChange = (overrides: Record<string, Answer> = {}): Record<string, Answer> => ({
  'GET /pulls': { body: [pull()] },
  'GET /pulls/7': { body: { ...pull(), mergeable: true, changed_files: 1 } },
  'GET /actions/workflows/studio.yml/runs': {
    body: { workflow_runs: [run({ status: 'completed', conclusion: 'success' })] },
  },
  'GET /actions/workflows/CI.yml/runs': {
    body: { workflow_runs: [run({ status: 'completed', conclusion: 'success', title: 'CI' })] },
  },
  [`GET /commits/${SHA}/statuses`]: { body: [{ context: 'Vercel', state: 'success' }] },
  'GET /issues/7/comments': { body: [vercelComment] },
  'GET /pulls/7/files': { body: [{ filename: 'src/locales/en.json', status: 'modified' }] },
  'PUT /pulls/7/merge': { body: { merged: true } },
  [`DELETE /git/refs/heads/${BRANCH}`]: { status: 204 },
  ...overrides,
});

describe('StudioGitHub', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe(listChanges, () => {
    it('lists an open studio change with its state and preview', async () => {
      stubGitHub(readyChange());

      await expect(listChanges()).resolves.toStrictEqual([
        {
          branch: BRANCH,
          title: 'Home page',
          kind: 'text',
          state: 'ready',
          pullNumber: 7,
          headSha: SHA,
          previewUrl: 'https://supa-fly-git-studio-text-1-m-e413.vercel.app',
          logUrl: null,
          blockedFiles: [],
        },
      ]);
    });

    it('does not list a fork pull request from a studio branch', async () => {
      stubGitHub(
        readyChange({
          'GET /pulls': { body: [pull({ repo: 'stranger/Supa-Fly', ref: 'studio/x' })] },
        }),
      );

      await expect(listChanges()).resolves.toStrictEqual([]);
    });

    it('does not take a preview link from a comment by anyone but Vercel', async () => {
      stubGitHub(
        readyChange({
          'GET /issues/7/comments': {
            body: [{ ...vercelComment, user: { login: 'stranger', type: 'User' } }],
          },
        }),
      );

      const [change] = await listChanges();

      expect(change?.previewUrl).toBeNull();
    });

    it('lists a request whose run is still working before it has a pull request', async () => {
      const branch = 'studio/request-1765152000000';
      stubGitHub(
        readyChange({
          'GET /pulls': { body: [] },
          'GET /actions/workflows/studio.yml/runs': {
            body: {
              workflow_runs: [
                run({ status: 'in_progress', conclusion: null, title: `studio ${branch}` }),
              ],
            },
          },
        }),
      );

      await expect(listChanges()).resolves.toMatchObject([
        { branch, kind: 'request', state: 'working', pullNumber: null },
      ]);
    });

    it('throws when GitHub refuses the token', async () => {
      stubGitHub({ 'GET /pulls': { status: 401, body: { message: 'Bad credentials' } } });

      await expect(listChanges()).rejects.toThrow('401');
    });
  });

  describe(publishChange, () => {
    it('squash-merges the checked head and deletes the branch', async () => {
      const calls = stubGitHub(readyChange());

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({ ok: true });

      expect(calls.find((call) => call.endpoint === 'PUT /pulls/7/merge')?.body).toStrictEqual({
        merge_method: 'squash',
        sha: SHA,
        commit_title: 'feat: apply a studio change (#7)',
      });
      expect(calls.at(-1)?.endpoint).toBe(`DELETE /git/refs/heads/${BRANCH}`);
    });

    it('refuses a change with no CI runs', async () => {
      const calls = stubGitHub(
        readyChange({ 'GET /actions/workflows/CI.yml/runs': { body: { workflow_runs: [] } } }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'not_ready',
      });
      expect(calls.map((call) => call.endpoint)).not.toContain('PUT /pulls/7/merge');
    });

    it('refuses a change with no Vercel status', async () => {
      stubGitHub(readyChange({ [`GET /commits/${SHA}/statuses`]: { body: [] } }));

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'not_ready',
      });
    });

    it('refuses a change that touches a blocked file', async () => {
      const calls = stubGitHub(
        readyChange({
          'GET /pulls/7': { body: { ...pull(), mergeable: true, changed_files: 2 } },
          'GET /pulls/7/files': {
            body: [
              { filename: 'src/locales/en.json', status: 'modified' },
              { filename: 'src/libs/Env.ts', status: 'modified' },
            ],
          },
        }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'blocked_files',
      });
      expect(calls.map((call) => call.endpoint)).not.toContain('PUT /pulls/7/merge');
    });

    it('refuses a change that renames a blocked file into an allowed path', async () => {
      stubGitHub(
        readyChange({
          'GET /pulls/7/files': {
            body: [
              {
                filename: 'src/components/home/Env.ts',
                previous_filename: 'src/libs/Env.ts',
                status: 'renamed',
              },
            ],
          },
        }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'blocked_files',
      });
    });

    it('refuses a change when GitHub lists fewer files than the pull request has', async () => {
      stubGitHub(
        readyChange({ 'GET /pulls/7': { body: { ...pull(), mergeable: true, changed_files: 5 } } }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'blocked_files',
      });
    });

    it('reports a head that moved since it was checked', async () => {
      stubGitHub(
        readyChange({ 'PUT /pulls/7/merge': { status: 409, body: { message: 'Head moved' } } }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({ ok: false, reason: 'moved' });
    });

    it('refuses a fork pull request from a studio branch', async () => {
      const calls = stubGitHub(
        readyChange({ 'GET /pulls': { body: [pull({ repo: 'stranger/Supa-Fly' })] } }),
      );

      await expect(publishChange(BRANCH)).resolves.toStrictEqual({
        ok: false,
        reason: 'not_ready',
      });
      expect(calls.map((call) => call.endpoint)).not.toContain('PUT /pulls/7/merge');
    });
  });

  describe(discardChange, () => {
    it('closes the pull request and deletes the branch', async () => {
      const calls = stubGitHub(readyChange({ 'PATCH /pulls/7': { body: {} } }));

      await discardChange(BRANCH);

      expect(calls.filter((call) => call.endpoint !== 'GET /pulls')).toStrictEqual([
        { endpoint: 'PATCH /pulls/7', body: { state: 'closed' } },
        { endpoint: `DELETE /git/refs/heads/${BRANCH}`, body: undefined },
      ]);
    });

    it('refuses a branch the studio does not own', async () => {
      stubGitHub({});

      await expect(discardChange('main')).rejects.toThrow('studio branch');
    });
  });

  describe(readDesignTab, () => {
    it('reads the changes and the chosen section from main', async () => {
      stubGitHub(
        readyChange({
          'GET /contents/src/locales/en.json': {
            body: {
              sha: 'b'.repeat(40),
              encoding: 'base64',
              content: btoa(JSON.stringify({ IndexPage: { hero_cta: 'Build my trip' } })),
            },
          },
        }),
      );

      await expect(readDesignTab('IndexPage')).resolves.toMatchObject({
        ok: true,
        changes: [{ branch: BRANCH, state: 'ready' }],
        copy: [{ key: 'hero_cta', value: 'Build my trip' }],
      });
    });

    it('returns an error result when GitHub refuses the token', async () => {
      stubGitHub({ 'GET /pulls': { status: 401, body: { message: 'Bad credentials' } } });

      await expect(readDesignTab('IndexPage')).resolves.toStrictEqual({ ok: false });
    });
  });

  describe(isStudioConnected, () => {
    it('reports a token as connected', () => {
      expect(isStudioConnected()).toBeTruthy();
    });
  });

  describe(startStudioRun, () => {
    it('starts the studio workflow on main with the change as inputs', async () => {
      const calls = stubGitHub({
        'POST /actions/workflows/studio.yml/dispatches': { status: 204 },
      });

      await startStudioRun({ branch: BRANCH, mode: 'translate', request: '' });

      expect(calls).toStrictEqual([
        {
          endpoint: 'POST /actions/workflows/studio.yml/dispatches',
          body: { ref: 'main', inputs: { branch: BRANCH, mode: 'translate', request: '' } },
        },
      ]);
    });

    it('refuses a branch the studio does not own', async () => {
      const calls = stubGitHub({});

      await expect(
        startStudioRun({ branch: 'main', mode: 'request', request: 'Hi' }),
      ).rejects.toThrow('studio branch');
      expect(calls).toStrictEqual([]);
    });
  });

  describe(readMessages, () => {
    it('reads en.json on main with its blob sha', async () => {
      stubGitHub({
        'GET /contents/src/locales/en.json': {
          body: {
            sha: 'b'.repeat(40),
            encoding: 'base64',
            content: btoa(JSON.stringify({ IndexPage: { hero_cta: 'Build my trip' } })),
          },
        },
      });

      await expect(readMessages()).resolves.toStrictEqual({
        messages: { IndexPage: { hero_cta: 'Build my trip' } },
        sha: 'b'.repeat(40),
      });
    });
  });

  describe(createTextChange, () => {
    const answers = {
      'GET /git/ref/heads/main': { body: { object: { sha: SHA } } },
      'POST /git/refs': { status: 201, body: {} },
      'PUT /contents/src/locales/en.json': { status: 201, body: {} },
      'POST /pulls': { status: 201, body: { number: 8 } },
    };

    it('branches from main, commits en.json against the sha it read and opens a pull request', async () => {
      const calls = stubGitHub(answers);

      await expect(
        createTextChange({
          branch: BRANCH,
          title: 'IndexPage',
          messages: { IndexPage: { hero_cta: 'Spin' } },
          sha: 'b'.repeat(40),
        }),
      ).resolves.toStrictEqual({ ok: true });

      expect(calls.map((call) => call.endpoint)).toStrictEqual(Object.keys(answers));
      expect(calls[1]?.body).toStrictEqual({ ref: `refs/heads/${BRANCH}`, sha: SHA });
      expect(calls[2]?.body).toStrictEqual({
        message: 'fix: update site copy from the studio',
        content: btoa(`${JSON.stringify({ IndexPage: { hero_cta: 'Spin' } }, null, 2)}\n`),
        sha: 'b'.repeat(40),
        branch: BRANCH,
      });
      expect(calls[3]?.body).toMatchObject({ title: 'IndexPage', head: BRANCH, base: 'main' });
    });

    it('reports en.json changed on main since it was read and deletes the new branch', async () => {
      const calls = stubGitHub({
        ...answers,
        'PUT /contents/src/locales/en.json': { status: 409, body: { message: 'sha mismatch' } },
        [`DELETE /git/refs/heads/${BRANCH}`]: { status: 204 },
      });

      await expect(
        createTextChange({ branch: BRANCH, title: 'IndexPage', messages: {}, sha: 'c'.repeat(40) }),
      ).resolves.toStrictEqual({ ok: false, reason: 'stale' });
      expect(calls.at(-1)?.endpoint).toBe(`DELETE /git/refs/heads/${BRANCH}`);
    });
  });
});
