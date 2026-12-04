import { detectBot, request, slidingWindow } from '@arcjet/next';
import arcjet from '@/libs/Arcjet';
import { checkKillSwitch } from '@/utils/KillSwitchGate';
import { Env } from './Env';
import { getNuiteeSetup } from './NuiteeConnect';
import { getKillSwitch, isSpinTripConnected } from './SpinTrip';

// Holds and builds call Nuitee, so each gets a bot check and its own rate limit per IP.
const guards = {
  hold: arcjet
    .withRule(detectBot({ mode: 'LIVE', allow: [] }))
    .withRule(slidingWindow({ mode: 'LIVE', interval: '10m', max: 8 })),
  build: arcjet
    .withRule(detectBot({ mode: 'LIVE', allow: [] }))
    .withRule(slidingWindow({ mode: 'LIVE', interval: '10m', max: 12 })),
};

/**
 * Runs Arcjet's bot check and rate limit on the current request. Skipped when Arcjet isn't set up.
 * @param kind - What the request does: hold a trip or build one.
 * @returns True when the request may go on.
 */
export const passesBotAndRateChecks = async (kind: keyof typeof guards) => {
  if (!Env.ARCJET_KEY) {
    return true;
  }

  const decision = await guards[kind].protect(await request());

  return !decision.isDenied();
};

/**
 * Checks SpinTrip's kill switch for the Nuitee mode the site runs on.
 * @returns Null when holds may go on, or why they may not.
 */
export const checkSiteKillSwitch = async () =>
  await checkKillSwitch({
    mode: getNuiteeSetup().state === 'live' ? 'live' : 'sandbox',
    connected: isSpinTripConnected(),
    read: getKillSwitch,
  });
