/**
 * Why checkout refused to hold a trip.
 */
export type GateRefusal = 'paused' | 'switch_unreadable';

/**
 * Checks SpinTrip's `spin_paused` kill switch before any hold. It refuses when the switch is on. In live mode it also
 * refuses when the switch can't be read (fail closed); in the sandbox it skips the check when SpinTrip's Supabase
 * isn't connected.
 * @param options - The Nuitee mode, whether SpinTrip's Supabase is connected, and how to read the switch.
 * @returns Null when checkout may go on, or why it may not.
 */
export const checkKillSwitch = async (options: {
  mode: 'live' | 'sandbox';
  connected: boolean;
  read: () => Promise<{ enabled: boolean } | null>;
}): Promise<GateRefusal | null> => {
  if (!options.connected) {
    return options.mode === 'live' ? 'switch_unreadable' : null;
  }

  // Caught to decide what an unreadable switch means; the caller logs nothing secret either way.
  try {
    const killSwitch = await options.read();

    if (killSwitch?.enabled) {
      return 'paused';
    }

    return killSwitch === null && options.mode === 'live' ? 'switch_unreadable' : null;
  } catch {
    return options.mode === 'live' ? 'switch_unreadable' : null;
  }
};
