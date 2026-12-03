import { createClient } from '@supabase/supabase-js';
import { FUNNEL_STEPS } from '@/utils/SpinTripStats';
import { Env } from './Env';

const PAGE_SIZE = 1000;

/**
 * Checks whether SpinTrip's Supabase URL and secret key are set.
 * @returns True when both are set.
 */
export const isSpinTripConnected = () =>
  Boolean(Env.SPINTRIP_SUPABASE_URL && Env.SPINTRIP_SUPABASE_SECRET_KEY);

/**
 * Creates a client with SpinTrip's secret key, which bypasses row-level security. Server only.
 * @returns A Supabase client.
 * @throws {Error} When the URL or secret key is missing.
 */
const spinTrip = () => {
  if (!Env.SPINTRIP_SUPABASE_URL || !Env.SPINTRIP_SUPABASE_SECRET_KEY) {
    throw new Error('SPINTRIP_SUPABASE_URL and SPINTRIP_SUPABASE_SECRET_KEY must be set');
  }

  return createClient(Env.SPINTRIP_SUPABASE_URL, Env.SPINTRIP_SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

/**
 * Reads every row of a query, a page at a time, since Supabase returns at most 1,000 rows per request.
 * @param page - Fetches the rows between two offsets, inclusive.
 * @returns Every row the query matches.
 * @throws {Error} When Supabase returns an error.
 */
const fetchAll = async <T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) => {
  const rows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    // Pages must be read in order to know when to stop.
    // oxlint-disable-next-line no-await-in-loop
    const { data, error } = await page(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message);
    }

    rows.push(...(data ?? []));

    if (!data || data.length < PAGE_SIZE) {
      return rows;
    }
  }
};

/**
 * Reads the state and sign-up time of every waitlist entry. Emails stay in SpinTrip.
 * @returns The waitlist rows.
 */
export const getWaitlist = async () => {
  const client = spinTrip();

  return await fetchAll<{ state: string; created_at: string }>((from, to) =>
    client.from('waitlist').select('state, created_at').order('id').range(from, to),
  );
};

/**
 * Reads production funnel events on the main path over the last few days.
 * @param days - How many days back to read.
 * @returns The funnel events.
 */
export const getFunnelEvents = async (days: number) => {
  const client = spinTrip();
  const since = new Date(Date.now() - days * 86_400_000);

  return await fetchAll<{ name: string; visitor: string }>((from, to) =>
    client
      .from('funnel_events')
      .select('name, visitor')
      .eq('env', 'production')
      .in('name', [...FUNNEL_STEPS])
      .gte('at', since.toISOString())
      .order('id')
      .range(from, to),
  );
};

/**
 * Reads the `spin_paused` kill switch.
 * @returns The switch, or null when the row is missing.
 * @throws {Error} When Supabase returns an error.
 */
export const getKillSwitch = async () => {
  const { data, error } = await spinTrip()
    .from('switches')
    .select('enabled, note, updated_at')
    .eq('name', 'spin_paused')
    .maybeSingle<{ enabled: boolean; note: string; updated_at: string }>();

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

/**
 * Turns the `spin_paused` kill switch on (bookings stop) or off (bookings resume).
 * @param enabled - Whether bookings should be paused.
 * @throws {Error} When Supabase returns an error.
 */
export const setKillSwitch = async (enabled: boolean) => {
  const { error } = await spinTrip().from('switches').update({ enabled }).eq('name', 'spin_paused');

  if (error) {
    throw new Error(error.message);
  }
};
