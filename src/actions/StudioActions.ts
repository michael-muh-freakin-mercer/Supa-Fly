'use server';

import { getLocale } from 'next-intl/server';
import { requireAdmin } from '@/libs/Admin';
import { redirect } from '@/libs/I18nNavigation';
import { logger } from '@/libs/Logger';
import {
  createTextChange,
  discardChange,
  publishChange,
  readMessages,
  startStudioRun,
} from '@/libs/StudioGitHub';
import { applyCopyEdits } from '@/utils/StudioCopy';
import {
  readBranchForm,
  readCopyForm,
  readRequestForm,
  readReviseForm,
} from '@/validations/StudioValidation';

type Outcome = { ok: true } | { ok: false; reason: string; key?: string };

/**
 * Runs GitHub work, turning a failed call into an outcome the page can show in one line.
 * @param work - The GitHub calls.
 * @returns Their outcome, or a `github` failure.
 */
const withGitHub = async (work: () => Promise<Outcome>): Promise<Outcome> => {
  try {
    return await work();
  } catch (error) {
    logger.error('A design tab action could not reach GitHub', { error: String(error) });

    return { ok: false, reason: 'github' };
  }
};

/**
 * Goes back to the design tab with the outcome in the address.
 * @param query - The section, and the error or notice to show.
 */
const backToDesign = async (query: Record<string, string>) => {
  redirect({ href: { pathname: '/dashboard/design', query }, locale: await getLocale() });
};

/**
 * Saves edited English copy as a new studio change, then starts the run that updates French on the same branch.
 * @param formData - The text editor's form.
 */
export const saveCopyAction = async (formData: FormData) => {
  await requireAdmin();
  const form = readCopyForm(formData);
  const section = form?.section ?? '';

  if (!form || form.edits.length === 0) {
    await backToDesign({ section, error: form ? 'no_changes' : 'invalid' });

    return;
  }

  const outcome = await withGitHub(async () => {
    const main = await readMessages();
    const applied = applyCopyEdits(main.messages, form.edits);

    if (!applied.ok) {
      return applied;
    }

    const branch = `studio/text-${Date.now()}`;
    const created = await createTextChange({
      branch,
      title: form.section,
      messages: applied.messages,
      sha: main.sha,
    });

    if (!created.ok) {
      return { ok: false, reason: 'stale', key: form.section };
    }

    await startStudioRun({ branch, mode: 'translate', request: '' });

    return { ok: true };
  });

  await backToDesign(
    outcome.ok
      ? { section, notice: 'saved' }
      : { section, error: outcome.reason, ...(outcome.key ? { key: outcome.key } : {}) },
  );
};

/**
 * Publishes a ready change to the live site.
 * @param formData - Carries the change's `branch`.
 */
export const publishChangeAction = async (formData: FormData) => {
  await requireAdmin();
  const branch = readBranchForm(formData);

  if (!branch) {
    await backToDesign({ error: 'invalid' });

    return;
  }

  const outcome = await withGitHub(async () => await publishChange(branch));

  await backToDesign(outcome.ok ? { notice: 'published' } : { error: outcome.reason });
};

/**
 * Discards a change: closes its pull request and deletes its branch.
 * @param formData - Carries the change's `branch`.
 */
export const discardChangeAction = async (formData: FormData) => {
  await requireAdmin();
  const branch = readBranchForm(formData);

  if (!branch) {
    await backToDesign({ error: 'invalid' });

    return;
  }

  const outcome = await withGitHub(async () => {
    await discardChange(branch);

    return { ok: true };
  });

  await backToDesign(outcome.ok ? { notice: 'discarded' } : { error: outcome.reason });
};

/**
 * Asks Claude for a design change on a new studio branch.
 * @param formData - Carries the `request`.
 */
export const requestChangeAction = async (formData: FormData) => {
  await requireAdmin();
  const request = readRequestForm(formData);

  if (!request) {
    await backToDesign({ error: 'request' });

    return;
  }

  const outcome = await withGitHub(async () => {
    await startStudioRun({ branch: `studio/request-${Date.now()}`, mode: 'request', request });

    return { ok: true };
  });

  await backToDesign(outcome.ok ? { notice: 'requested' } : { error: outcome.reason });
};

/**
 * Sends a follow-up on an open change: Claude works on the same branch, so the same pull request and preview update.
 * @param formData - Carries the change's `branch` and the follow-up `request`.
 */
export const reviseChangeAction = async (formData: FormData) => {
  await requireAdmin();
  const revision = readReviseForm(formData);

  if (!revision) {
    await backToDesign({ error: 'request' });

    return;
  }

  const outcome = await withGitHub(async () => {
    await startStudioRun({ branch: revision.branch, mode: 'request', request: revision.request });

    return { ok: true };
  });

  await backToDesign(outcome.ok ? { notice: 'revised' } : { error: outcome.reason });
};
