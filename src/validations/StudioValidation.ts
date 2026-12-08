import * as z from 'zod';
import { STUDIO_BRANCH } from '@/utils/Studio';

const copyFormSchema = z
  .object({
    section: z.string().min(1),
    key: z.array(z.string().min(1)),
    before: z.array(z.string()),
    after: z.array(z.string()),
  })
  .refine(
    (form) => form.key.length === form.before.length && form.key.length === form.after.length,
  );

/**
 * Turns the line breaks a browser posts (CRLF) back into the newlines the locale file uses.
 * @param text - The posted text.
 * @returns The text with plain newlines.
 */
const plainNewlines = (text: string) => text.replaceAll('\r\n', '\n');

/**
 * Reads the text editor's form: one key, original text and edited text per message.
 * @param formData - The posted form.
 * @returns The section and the messages that changed, or null when the form is malformed.
 */
export const readCopyForm = (formData: FormData) => {
  const parsed = copyFormSchema.safeParse({
    section: formData.get('section'),
    key: formData.getAll('key'),
    before: formData.getAll('before'),
    after: formData.getAll('after'),
  });

  if (!parsed.success) {
    return null;
  }

  const form = parsed.data;
  const edits = form.key
    .map((key, index) => ({
      section: form.section,
      key,
      before: plainNewlines(form.before[index] ?? ''),
      after: plainNewlines(form.after[index] ?? ''),
    }))
    .filter((edit) => edit.after !== edit.before);

  return { section: form.section, edits };
};

/**
 * Reads the studio branch a change's Publish or Discard button posts.
 * @param formData - The posted form.
 * @returns The branch, or null when it is not a studio branch.
 */
export const readBranchForm = (formData: FormData) => {
  const parsed = z.string().regex(STUDIO_BRANCH).safeParse(formData.get('branch'));

  return parsed.success ? parsed.data : null;
};

export const REQUEST_MAX = 2000;

const requestSchema = z
  .string()
  .transform(plainNewlines)
  .pipe(
    z
      .string()
      .max(REQUEST_MAX)
      .refine((request) => request.trim() !== ''),
  );

/**
 * Reads what the admin asked Claude to change.
 * @param formData - The request form.
 * @returns The request, 1 to 2000 characters, or null.
 */
export const readRequestForm = (formData: FormData) => {
  const parsed = requestSchema.safeParse(formData.get('request'));

  return parsed.success ? parsed.data : null;
};

/**
 * Reads a follow-up on an open change.
 * @param formData - The revise form: the change's `branch` and the `request`.
 * @returns Both, or null when either is invalid.
 */
export const readReviseForm = (formData: FormData) => {
  const branch = readBranchForm(formData);
  const request = readRequestForm(formData);

  return branch && request ? { branch, request } : null;
};
