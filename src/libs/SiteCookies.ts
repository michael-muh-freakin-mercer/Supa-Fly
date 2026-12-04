import type { cookies } from 'next/headers';
import { Env } from './Env';

type CookieStore = Awaited<ReturnType<typeof cookies>>;

// The trips this browser held, newest first, so "Your trips" can list them without an account.
const TRIPS_COOKIE = 'spintrip_trips';
const MAX_TRIPS = 20;
const YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * Reads the trip references this browser saved.
 * @param store - The request's cookies.
 * @returns The references, newest first.
 */
export const readRememberedTrips = (store: CookieStore) =>
  (store.get(TRIPS_COOKIE)?.value ?? '')
    .split('.')
    .filter((reference) => /^[\w-]{20,40}$/u.test(reference));

/**
 * Saves a trip reference in this browser, in an httpOnly cookie. Only a server action or route handler can call it.
 * @param store - The request's cookies.
 * @param reference - The trip's reference.
 */
export const rememberTrip = (store: CookieStore, reference: string) => {
  const trips = [reference, ...readRememberedTrips(store).filter((saved) => saved !== reference)];
  store.set(TRIPS_COOKIE, trips.slice(0, MAX_TRIPS).join('.'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: Env.NODE_ENV === 'production',
    maxAge: YEAR_SECONDS,
    path: '/',
  });
};
