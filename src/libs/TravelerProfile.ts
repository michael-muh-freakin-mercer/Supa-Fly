import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { travelerProfileSchema, tripBuildSchema } from '@/models/Schema';
import type { ProfileAnswers } from '@/validations/ProfileValidation';
import { readStoredAnswers } from '@/validations/ProfileValidation';
import { db } from './DB';

/**
 * Reads a traveler's answers.
 * @param id - The profile id from their cookie.
 * @returns The answers, or undefined without a profile.
 */
export const getProfileAnswers = async (id: string | undefined) => {
  const [profile] = id
    ? await db.select().from(travelerProfileSchema).where(eq(travelerProfileSchema.id, id))
    : [];

  return profile && readStoredAnswers(profile.answers);
};

/**
 * Saves a traveler's answers, making the profile on the first one.
 * @param options - The profile id, if there is one yet, and the answers.
 * @returns The profile id.
 */
export const saveProfileAnswers = async (options: {
  id: string | undefined;
  answers: ProfileAnswers;
}) => {
  const id = options.id ?? randomBytes(18).toString('base64url');
  await db
    .insert(travelerProfileSchema)
    .values({ id, answers: options.answers })
    .onConflictDoUpdate({ target: travelerProfileSchema.id, set: { answers: options.answers } });

  return id;
};

/**
 * Deletes a profile and every answer in it. Builds made from it keep their trips but lose the link to it.
 * @param id - The profile id.
 */
export const deleteProfile = async (id: string) => {
  await db
    .update(tripBuildSchema)
    .set({ profileId: null })
    .where(eq(tripBuildSchema.profileId, id));
  await db.delete(travelerProfileSchema).where(eq(travelerProfileSchema.id, id));
};
