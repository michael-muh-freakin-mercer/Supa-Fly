import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Env } from '@/libs/Env';
import type { EditorsPick } from '@/validations/EditorsPickValidation';
import { editorsPicksSchema } from '@/validations/EditorsPickValidation';

// Editors' picks, written by hand. Empty until we've picked: copy the template in `docs/editors-picks.md`.
const EDITORS_PICKS: EditorsPick[] = [];

/**
 * Lists the editors' picks. Tests point `EDITORS_PICKS_FIXTURE` at a JSON file of picks to use instead.
 * @returns The picks, checked against the schema.
 */
export const getEditorsPicks = () => {
  if (!Env.EDITORS_PICKS_FIXTURE) {
    return editorsPicksSchema.parse(EDITORS_PICKS);
  }

  const file = path.resolve(process.cwd(), Env.EDITORS_PICKS_FIXTURE);

  return editorsPicksSchema.parse(JSON.parse(readFileSync(file, 'utf-8')));
};

/**
 * Finds one editors' pick.
 * @param slug - The pick's slug.
 * @returns The pick, or undefined.
 */
export const findEditorsPick = (slug: string) =>
  getEditorsPicks().find((pick) => pick.slug === slug);
