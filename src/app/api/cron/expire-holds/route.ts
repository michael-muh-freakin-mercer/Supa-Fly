import { Env } from '@/libs/Env';
import { logger } from '@/libs/Logger';
import { getNuitee } from '@/libs/NuiteeConnect';
import { expireHolds } from '@/libs/SiteBooking';

/**
 * Runs every 15 minutes (Vercel Schedule, `vercel.json`): cancels booked hotels whose flight was never paid, and
 * releases holds nobody paid for. Only Vercel's scheduler, with `CRON_SECRET`, may call it.
 * @param request - The scheduled call.
 * @returns How many trips were cancelled and released.
 */
export const GET = async (request: Request) => {
  if (!Env.CRON_SECRET || request.headers.get('authorization') !== `Bearer ${Env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const nuitee = getNuitee();

  if (!nuitee) {
    return Response.json({ cancelled: 0, released: 0 });
  }

  const result = await expireHolds(nuitee);

  if (result.cancelled > 0 || result.released > 0) {
    logger.info('Expired site holds', result);
  }

  return Response.json(result);
};
