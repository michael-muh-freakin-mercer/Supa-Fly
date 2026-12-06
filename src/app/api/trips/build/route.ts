import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { findAirport } from '@/data/Airports';
import { findDestination } from '@/data/Destinations';
import { logger } from '@/libs/Logger';
import { getNuitee } from '@/libs/NuiteeConnect';
import { readProfileId } from '@/libs/SiteCookies';
import { passesBotAndRateChecks } from '@/libs/SiteGuard';
import { getProfileAnswers } from '@/libs/TravelerProfile';
import { createBuild, findCachedBuild, finishBuild } from '@/libs/TripBuild';
import { runBuild } from '@/libs/TripBuilder';
import type { TripRequest } from '@/utils/SitePackage';
import { completeProfile } from '@/validations/ProfileValidation';
import { checkTripRequest, tripRequestSchema } from '@/validations/TripRequestValidation';

/**
 * Starts building trips for the traveler in this browser: checks the request, then prices in the background and
 * answers at once with the build's id, which the waiting page polls. The same profile and request within 15 minutes
 * gets the build already made.
 * @param request - The trip request, as JSON.
 * @returns The build's id, or why it didn't start.
 */
export const POST = async (request: Request) => {
  const nuitee = getNuitee();

  if (!nuitee) {
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }

  if (!(await passesBotAndRateChecks('build'))) {
    return Response.json({ error: 'blocked' }, { status: 429 });
  }

  const profileId = readProfileId(await cookies());
  const answers = await getProfileAnswers(profileId);
  const profile = answers && completeProfile(answers);

  if (!profileId || !profile) {
    return Response.json({ error: 'profile' }, { status: 409 });
  }

  const parsed = tripRequestSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return Response.json(
      {
        error: 'invalid',
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        ),
      },
      { status: 400 },
    );
  }

  const fieldErrors = checkTripRequest(parsed.data, new Date().toISOString().slice(0, 10));
  const origin = findAirport(parsed.data.origin);

  if (Object.keys(fieldErrors).length > 0 || !origin) {
    return Response.json({ error: 'invalid', fieldErrors }, { status: 400 });
  }

  const tripRequest: TripRequest = {
    checkin: parsed.data.checkin,
    checkout: parsed.data.checkout,
    origin: origin.code,
    adults: profile.party === 'couple' ? 2 : 1,
    budgetCents: parsed.data.budget * 100,
    occasion: parsed.data.occasion,
    pinned: parsed.data.pinned && findDestination(parsed.data.pinned)?.id,
    pick: undefined,
  };
  const cacheKey = `build:${createHash('sha256')
    .update(JSON.stringify([profileId, profile, tripRequest, nuitee.state]))
    .digest('base64url')}`;
  const cached = await findCachedBuild(cacheKey);

  if (cached) {
    return Response.json({ id: cached.id });
  }

  const id = await createBuild({ kind: 'build', cacheKey, profileId, request: tripRequest });

  after(async () => {
    await runBuild({ nuitee, buildId: id, request: tripRequest, profile, origin }).catch(
      async (error: unknown) => {
        logger.error('Trip build failed', { buildId: id, error: String(error) });
        await finishBuild(id, null);
      },
    );
  });

  return Response.json({ id });
};
