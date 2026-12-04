import { randomBytes } from 'node:crypto';
import { and, desc, eq, gt } from 'drizzle-orm';
import { tripBuildSchema } from '@/models/Schema';
import type { BuildProgress, BuildResult, TripRequest } from '@/utils/SitePackage';
import { db } from './DB';

// The same request within this long reuses the build instead of pricing again.
const BUILD_CACHE_MS = 15 * 60 * 1000;

export type TripBuild = typeof tripBuildSchema.$inferSelect;

/**
 * Finds a finished or running build for the same request, made in the last 15 minutes.
 * @param cacheKey - The request's cache key.
 * @param now - The time to judge by.
 * @returns The build, or undefined.
 */
export const findCachedBuild = async (cacheKey: string, now = new Date()) => {
  const [build] = await db
    .select()
    .from(tripBuildSchema)
    .where(
      and(
        eq(tripBuildSchema.cacheKey, cacheKey),
        gt(tripBuildSchema.createdAt, new Date(now.getTime() - BUILD_CACHE_MS)),
      ),
    )
    .orderBy(desc(tripBuildSchema.createdAt))
    .limit(1);

  return build?.status === 'failed' ? undefined : build;
};

/**
 * Starts a build: a row the waiting page polls, under a long random id that goes in its URL.
 * @param options - Whether it's a build or a pick pricing, its cache key, the profile and the request.
 * @returns The build's id.
 */
export const createBuild = async (options: {
  kind: TripBuild['kind'];
  cacheKey: string;
  profileId: string | undefined;
  request: TripRequest;
}) => {
  const id = randomBytes(18).toString('base64url');
  await db.insert(tripBuildSchema).values({
    id,
    kind: options.kind,
    cacheKey: options.cacheKey,
    profileId: options.profileId,
    status: 'running',
    request: options.request,
    progress: { pricing: [], priced: [] },
  });

  return id;
};

/**
 * Records which places a running build is pricing and which it has priced, for the waiting board.
 * @param id - The build.
 * @param progress - The places being priced and those done.
 */
export const updateBuildProgress = async (id: string, progress: BuildProgress) => {
  await db.update(tripBuildSchema).set({ progress }).where(eq(tripBuildSchema.id, id));
};

/**
 * Finishes a build with what it found, or marks it failed.
 * @param id - The build.
 * @param result - The packages and why nothing fit, or null when the build failed.
 */
export const finishBuild = async (id: string, result: BuildResult | null) => {
  await db
    .update(tripBuildSchema)
    .set(result ? { status: 'done', result } : { status: 'failed' })
    .where(eq(tripBuildSchema.id, id));
};

/**
 * Measures how long ago a build started.
 * @param build - The build.
 * @param now - The time to measure to.
 * @returns The age in milliseconds.
 */
export const buildAgeMs = (build: TripBuild, now = new Date()) =>
  now.getTime() - build.createdAt.getTime();

/**
 * Reads a build.
 * @param id - The build.
 * @returns The build, or undefined.
 */
export const getBuild = async (id: string) => {
  const [build] = await db.select().from(tripBuildSchema).where(eq(tripBuildSchema.id, id));

  return build;
};
